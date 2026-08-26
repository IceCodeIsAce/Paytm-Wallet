const zod = require("zod")
const { User,Account } = require("../db");
const { Router } = require("express")
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config");
const {authMiddleware}= require("../middleware")
const signupBody = zod.object({
    username: zod.string().email(),
	firstName: zod.string(),
	lastName: zod.string(),
	password: zod.string()
})
const router =Router();

router.post("/signup", async (req, res) => {
    const { success } = signupBody.safeParse(req.body)
    if (!success) {
        return res.status(411).json({
            message: "Email already taken / Incorrect inputs",
            error: error.errors
        })
    }

    const existingUser = await User.findOne({
        username: req.body.username
    })

    if (existingUser) {
        return res.status(411).json({
            message: "Email already taken/Incorrect inputs"
        })
    }

    const user = await User.create({
        username: req.body.username,
        password: req.body.password,
        firstName: req.body.firstName,
        lastName: req.body.lastName,
    })
    const userId = user._id;
    //initailising the account with random  values 
    await Account.create({
        userId,
        balance: Math.floor(1 + Math.random() * 100000) * 100 
    })

    const token = jwt.sign({
        userId
    }, JWT_SECRET);

    res.json({
        message: "User created successfully",
        token: token
    })
})
const signinBody=zod.object({
    username: zod.string().email(),
	password: zod.string()
}
)
router.post("/signin", async (req, res) => {
    const { success } = signinBody.safeParse(req.body)
    if (!success) {
        return res.status(411).json({
            message: "Incorrect inputs "
        })
    }
    const user = await User.findOne({
        username: req.body.username,
        password: req.body.password
    })

    if (user) {
        const token = jwt.sign({
            userId:user._id
        }, JWT_SECRET);
        return res.status(200).json({
            token: token
        })
    }
    else{
        res.sendStatus(411).json({
            message: "Error while logging in"
        })
    }

    
})

router.get("/me", authMiddleware, async (req, res) => {
    const user = await User.findOne({ _id: req.userId });
    if (user) {
        return res.json({
            user: {
                username: user.username,
                firstName: user.firstName,
                lastName: user.lastName,
                _id: user._id
            }
        });
    } else {
        return res.status(404).json({ message: "User not found" });
    }
});
router.get("/bulk", async (req, res) => {
    const filter = req.query.filter || "";

    const users = await User.find({
        $or: [{
            firstName: {
                "$regex": filter, "$options": "i" 
            }
        }, {
            lastName: {
                "$regex": filter, "$options": "i" 
            }
        }]
    })

    res.json({
        user: users.map(user => ({
            username: user.username,
            firstName: user.firstName,
            lastName: user.lastName,
            _id: user._id
        }))
    })
})

const updateBody = zod.object({
    password: zod.string().optional(),
    firstName: zod.string().optional(),
    lastName: zod.string().optional(),
    currentPassword: zod.string().optional(), // Add currentPassword validation
});

router.put("/update", authMiddleware, async (req, res) => {
    const { success } = updateBody.safeParse(req.body);
    if (!success) {
        return res.status(411).json({
            message: "Error while updating information"
        });
    }

    const user = await User.findOne({ _id: req.userId });
    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    // Check if current password is provided and matches
    if (req.body.currentPassword && req.body.currentPassword !== user.password) {
        return res.status(403).json({ message: "Incorrect current password" });
    }

    // Update password if provided
    if (req.body.password) {
        req.body.password = req.body.password;  // Directly setting new password (no hashing)
    }

    await User.findOneAndUpdate({ _id: req.userId }, req.body, { new: true });

    res.json({
        message: "Updated successfully"
    });
});

router.delete("/deleteMe", authMiddleware, async (req, res) => {
    try {
        const user = await User.findOne({ _id: req.userId });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        // Verify the provided password before deleting
        if (!req.body.currentPassword || req.body.currentPassword !== user.password) {  // Plain text comparison
            return res.status(403).json({ message: "Incorrect password" });
        }

        // Delete any accounts associated with the user
        const accountDeletionResult = await Account.deleteMany({ userId: req.userId });
        console.log(`Deleted ${accountDeletionResult.deletedCount} associated accounts.`);

        // Delete the user
        const userDeletionResult = await User.findOneAndDelete({ _id: req.userId });
        if (userDeletionResult) {
            return res.json({ message: "User and associated accounts deleted successfully" });
        } else {
            return res.status(500).json({ message: "Failed to delete user" });
        }
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: "An error occurred while deleting the user", error: error.message });
    }
});


module.exports= router;