const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const mongoose = require("mongoose");

const dbName = "wallet_test_" + randomUUID().replaceAll("-", "");
process.env.JWT_SECRET = randomBytes(32).toString("hex");
const { app } = require("../index");
const { User, Account, Transfer, DemoLimit } = require("../db");
let server, base;

before(async () => {
    await mongoose.connect(process.env.WALLET_TEST_MONGO_URI || "mongodb://127.0.0.1:27017/?replicaSet=rs", {
        dbName, serverSelectionTimeoutMS: 5000,
    });
    await Promise.all([User.init(), Account.init(), Transfer.init(), DemoLimit.init()]);
    await new Promise(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
    base = "http://127.0.0.1:" + server.address().port + "/api/v1";
});
after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
});

async function request(path, { method = "GET", body, token, key } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (key) headers["Idempotency-Key"] = key;
    const res = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
    return { status: res.status, data: await res.json() };
}

test("accounts, authenticated search, concurrent transfers and profile lifecycle", async () => {
    const alice = { username: "alice@example.test", firstName: "Alice", lastName: "Test", password: "wallet-test" };
    const bob = { ...alice, username: "bob@example.test", firstName: "Bob [B]" };
    const post = (path, body, token) => request(path, { method: "POST", body, token });
    assert.equal((await post("/user/signup", {})).status, 400);
    const created = await post("/user/signup", alice);
    assert.equal(created.status, 201);
    assert.equal((await post("/user/signup", alice)).status, 409);
    const recipient = await post("/user/signup", bob);
    assert.equal(recipient.status, 201);
    assert.equal((await post("/user/signin", { ...alice, password: "incorrect" })).status, 401);
    const token = (await post("/user/signin", alice)).data.token;
    assert.ok(token);
    const profile = (await request("/user/me", { token })).data.user;
    assert.equal(profile.username, alice.username);
    assert.equal(profile.passwordHash, undefined);
    assert.equal((await request("/user/bulk")).status, 401);
    const found = (await request("/user/bulk?filter=%5B", { token })).data.user;
    assert.equal(found.length, 1);
    const to = found[0]._id;
    const balance = async token => (await request("/account/balance", { token })).data.balance;
    const original = await balance(token);
    const other = await balance(recipient.data.token);
    const transfer = (amount, key, id = to) => request("/account/transfer", {
        token, method: "POST", body: { amount, to: id }, key,
    });
    for (const invalid of [0, -1, 0.1, "100", original + 1]) assert.equal((await transfer(invalid)).status, 400);
    assert.equal((await transfer(1, undefined, profile._id)).status, 400);
    assert.equal((await transfer(1, undefined, new mongoose.Types.ObjectId().toString())).status, 400);
    assert.equal(await balance(token), original);
    const repeats = await Promise.all([transfer(29, "retry"), transfer(29, "retry")]);
    assert.deepEqual(repeats.map(r => r.status), [200, 200]);
    assert.equal((await transfer(30, "retry")).status, 409);
    const incoming = (await request("/account/history", { token: recipient.data.token })).data.transactions;
    assert.equal(incoming.length, 1);
    assert.equal(incoming[0].direction, "received");
    assert.equal(incoming[0].otherParty, "Alice Test");
    assert.equal(incoming[0].id, repeats[0].data.receipt.id);
    assert.equal(repeats[0].data.receipt.id, repeats[1].data.receipt.id);
    assert.equal(await balance(token), original - 29);
    assert.equal(await balance(recipient.data.token), other + 29);
    const payouts = await Promise.all([transfer(original - 29, "a"), transfer(original - 29, "b")]);
    assert.deepEqual(payouts.map(r => r.status).sort(), [200, 400]);
    assert.equal(await balance(token), 0);
    assert.equal(await balance(recipient.data.token), original + other);

    const update = body => request("/user/update", { method: "PUT", body, token });
    assert.equal((await update({ firstName: "Changed" })).status, 400);
    assert.equal((await update({ currentPassword: "wrong", password: "changed" })).status, 403);
    assert.equal((await update({ firstName: "Changed", currentPassword: alice.password, password: "changed" })).status, 200);
    assert.equal((await post("/user/signin", alice)).status, 401);
    assert.equal((await post("/user/signin", { ...alice, password: "changed" })).status, 200);
    assert.equal((await request("/user/me", { token })).data.user.firstName, "Changed");
    assert.equal((await request("/user/deleteMe", { method: "DELETE", body: { currentPassword: "changed" }, token })).status, 200);
    assert.equal((await request("/account/balance", { token })).status, 401);
    assert.equal(await Account.countDocuments({ userId: profile._id }), 0);
});

test("demo creation, scoped contacts, balances, history, reset, limits and expiry", async () => {
    const start = () => request("/demo", { method: "POST" });
    const first = await start();
    const second = await start();
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    const a = first.data.token, b = second.data.token;
    const contacts = async token => (await request("/user/bulk", { token })).data.user;
    const history = async token => (await request("/account/history", { token })).data.transactions;
    const balance = async token => (await request("/account/balance", { token })).data.balance;
    const pay = (token, to, amount) => request("/account/transfer", { method: "POST", body: { to, amount }, token });
    const [list, others] = await Promise.all([contacts(a), contacts(b)]);
    assert.equal(list.length, 5);
    assert.equal(others.length, 5);
    assert.ok(list.every(item => !others.some(other => other._id === item._id)));
    assert.equal((await request("/user/bulk?filter=mira%20shah", { token: a })).data.user.length, 1);
    const signup = await request("/user/signup", { method: "POST", body: {
        username: "scope@example.test", password: "test-wallet", firstName: "Scope", lastName: "Test",
    } });
    const real = signup.data.token;
    const person = (await request("/user/me", { token: real })).data.user;
    assert.ok((await contacts(real)).every(user => !user.username.endsWith("@demo.invalid")));
    assert.equal((await pay(real, list[0]._id, 1)).status, 400);
    assert.equal((await pay(a, person._id, 1)).status, 400);
    assert.equal((await pay(a, others[0]._id, 1)).status, 400);
    assert.equal((await request("/user/recipient/" + list[0]._id, { token: b })).status, 404);
    assert.equal((await request("/demo/reset", { method: "POST", token: real })).status, 403);
    assert.equal(await balance(a), 1000000);
    assert.equal((await pay(a, list[0]._id, 1000001)).status, 400);
    const sent = await pay(a, list[0]._id, 1234);
    assert.equal(sent.status, 200);
    assert.equal(sent.data.balance, 998766);
    assert.equal(sent.data.receipt.direction, "sent");
    assert.equal(sent.data.receipt.otherParty, list[0].firstName + " " + list[0].lastName);
    assert.ok(Date.parse(sent.data.receipt.date));
    assert.deepEqual(await history(a), [sent.data.receipt]);
    assert.deepEqual(await history(b), []);
    assert.equal(await balance(b), 1000000);
    assert.equal((await pay(b, others[0]._id, 10)).status, 200);
    assert.equal((await request("/demo/reset", { method: "POST", token: a })).status, 200);
    assert.equal(await balance(a), 1000000);
    assert.deepEqual(await history(a), []);
    assert.equal(await balance(b), 999990);
    assert.equal((await history(b)).length, 1);
    const owner = (await request("/user/me", { token: a })).data.user;
    await Account.updateOne({ userId: owner._id }, { $set: { demoActions: 100 } });
    assert.equal((await pay(a, list[0]._id, 1)).status, 429);
    assert.equal(await balance(a), 1000000);
    assert.equal((await fetch(base + "/demo", { method: "DELETE", headers: { Authorization: "Bearer " + a } })).status, 204);
    assert.equal(await User.countDocuments({ demoId: owner._id }), 0);
    assert.equal(await Account.countDocuments({ demoId: owner._id }), 0);
    assert.equal((await request("/user/me", { token: a })).status, 401);
    const old = (await request("/user/me", { token: b })).data.user;
    await User.updateOne({ _id: old._id }, { $set: { expiresAt: new Date(0) } });
    assert.equal((await request("/account/balance", { token: b })).status, 401);
    for (const model of [User, Account, Transfer, DemoLimit]) {
        assert.ok((await model.listIndexes()).some(i => i.key.expiresAt === 1 && i.expireAfterSeconds === 0));
    }
    await DemoLimit.updateMany({}, { $set: { count: 300 } });
    assert.equal((await start()).status, 429);
});

test("a legacy account keeps its balance and upgrades its password on sign-in", async () => {
    const user = await User.create({ username: "legacy@example.test", firstName: "Old", lastName: "Account", password: "legacy-password" });
    await Account.create({ userId: user._id, balance: 123 });
    const login = await request("/user/signin", { method: "POST", body: { username: user.username, password: user.password } });
    assert.equal(login.status, 200);
    const stored = await User.findById(user._id).select("+password +passwordHash");
    assert.equal(stored.password, undefined);
    assert.ok(stored.passwordHash);
    assert.equal((await request("/account/balance", { token: login.data.token })).data.balance, 123);
});
