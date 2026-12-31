const route = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function fail(status, message) {
    throw Object.assign(new Error(message), { status });
}

module.exports = { route, fail };
