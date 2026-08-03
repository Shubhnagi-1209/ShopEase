import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import cors from "cors";
import dotenv from 'dotenv';
import bcrypt from "bcrypt";
import User from "./models/User.js";
import Order from "./models/Order.js";
import PageView from "./models/PageView.js";

dotenv.config(); 

const PORT = process.env.PORT || 4000;
const app = express();
app.use(express.json());
app.use(cors('*'));

// Database Connection
mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
}).then(() => {
    console.log("Connected to Database");
}).catch((err) => {
    console.log(err);
    console.log("Connection Failed");
    process.exit(1);
});


// API Endpoint to check server status
app.get("/", (req, res) => {
    res.send("Express App Running!");
});

app.post("/signup", async (req, res) => {
    const { username, email, password } = req.body;

    try {
        let check = await User.findOne({ email: email });
        if (check) {
            return res.status(400).json({ success: false, error: "User already exists." ,});
        }

        const salt = await bcrypt.genSalt();
        const passwordHash = await bcrypt.hash(password, salt);

        let cart = {};
        for (let i = 0; i < 300; i++) {
            cart[i] = 0;
        }

        const user = new User({
            name: username,
            email: email,
            password: passwordHash,
            cartData: cart,
        });

        await user.save();

        const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
        res.json({ success: true, token, });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message});
    }
});

app.post("/login", async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email: email });
        if (user) {
            const passCompare = await bcrypt.compare(password, user.password);
            if (passCompare) {
                const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
                res.json({ success: true, token,});
            } else {
                res.json({ success: false, error: "Incorrect Credentials.", });
            }
        } else {
            res.json({ success: false, error: "Incorrect E-mail." ,});
        }
    } catch (error) {
        res.status(500).json({ success: false, error: error.message ,});
    }
});


const fetchUser = async (req,res,next) => {
    const token = req.header('auth-token');
    if(!token){
        res.status(401).send({error:"Please Login In."})
    }
    else{
        try{
            const data = jwt.verify(token,process.env.JWT_SECRET);
            req.user = data;
            next();
        }
        catch(err){
            res.status(401).send({error:"Please Login In."})
        }
    }
}

app.post("/addtocart", fetchUser, async (req,res) => {
    let userData = await User.findOne({_id:req.user.id});
    userData.cartData[req.body.itemId] += 1;
    await User.findOneAndUpdate({_id:req.user.id},{cartData:userData.cartData});
    res.send("Added to Cart!");
})

app.post("/removefromcart", fetchUser, async (req,res) => {
    let userData = await User.findOne({_id:req.user.id});
    if(userData.cartData[req.body.itemId]>0)userData.cartData[req.body.itemId] -= 1;
    await User.findOneAndUpdate({_id:req.user.id},{cartData:userData.cartData});
    res.send("Removed From Cart!");
})

app.post("/getcart", fetchUser, async (req,res) => {
    let userData = await User.findOne({_id:req.user.id});
    res.json(userData.cartData);
})

// ─── Place Order (wires Cart → Orders collection) ──────────────────────────
app.post("/placeorder", fetchUser, async (req, res) => {
    try {
        const { items, total } = req.body;
        if (!items || items.length === 0) {
            return res.status(400).json({ success: false, error: "No items in order." });
        }

        const order = new Order({
            userId: req.user.id,
            items,
            total,
            status: "completed",
        });
        await order.save();

        // Clear cart after placing order
        let emptyCart = {};
        for (let i = 0; i < 300; i++) emptyCart[i] = 0;
        await User.findOneAndUpdate({ _id: req.user.id }, { cartData: emptyCart });

        res.json({ success: true, orderId: order._id });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ─── Track Page View ────────────────────────────────────────────────────────
app.post("/trackview", async (req, res) => {
    try {
        const { productId, category } = req.body;
        const token = req.header('auth-token');
        let userId = null;
        if (token) {
            try {
                const data = jwt.verify(token, process.env.JWT_SECRET);
                userId = data.id;
            } catch (_) { /* anonymous view */ }
        }

        await PageView.create({ productId, category, userId });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});


// ══════════════════════════════════════════════════════════════════════════════
// ANALYTICS ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// Product catalog — mirrors the static frontend data (used by seed + cart analysis)
const PRODUCT_CATALOG = [
    { id: 1,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 50.0  },
    { id: 2,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 3,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 60.0  },
    { id: 4,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 100.0 },
    { id: 5,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 6,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 7,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 8,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 9,  name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 10, name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 11, name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 12, name: "Striped Flutter Sleeve Overlap Collar Peplum Hem Blouse",        category: "women", price: 85.0  },
    { id: 13, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 14, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 15, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 16, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 17, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 18, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 19, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 20, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 21, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 22, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 23, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 24, name: "Men Green Solid Zippered Full-Zip Slim Fit Bomber Jacket",       category: "men",   price: 85.0  },
    { id: 25, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 26, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 27, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 28, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 29, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 30, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 31, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 32, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 33, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 34, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 35, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
    { id: 36, name: "Boys Orange Colourblocked Hooded Sweatshirt",                    category: "kid",   price: 85.0  },
];

// Helper: pick a random item weighted by index (lower index = slightly more popular)
const pickWeightedProduct = () => {
    const weights = PRODUCT_CATALOG.map((_, i) => Math.max(5, 40 - i));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) return PRODUCT_CATALOG[i];
    }
    return PRODUCT_CATALOG[0];
};

// ── Overview KPIs ─────────────────────────────────────────────────────────────
app.get("/analytics/overview", async (req, res) => {
    try {
        const pipeline = [
            { "$match": { "status": "completed" } },
            { "$group": { "_id": null, "totalRevenue": { "$sum": "$total" }, "totalOrders": { "$sum": 1 }, "avgOrderValue": { "$avg": "$total" } } }
        ];
        const [revenueResult, totalUsers] = await Promise.all([
            Order.aggregate(pipeline),
            User.countDocuments(),
        ]);

        const { totalRevenue = 0, totalOrders = 0, avgOrderValue = 0 } = revenueResult[0] || {};
        res.json({
            totalRevenue: Math.round(totalRevenue * 100) / 100,
            totalOrders,
            totalUsers,
            avgOrderValue: Math.round(avgOrderValue * 100) / 100,
            pipeline,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── Revenue Over Time (last 30 days, day-by-day) ─────────────────────────────
app.get("/analytics/revenue-over-time", async (req, res) => {
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const pipeline = [
            { "$match": { "createdAt": { "$gte": thirtyDaysAgo }, "status": "completed" } },
            { "$group": {
                "_id": { "$dateToString": { "format": "%Y-%m-%d", "date": "$createdAt" } },
                "revenue": { "$sum": "$total" },
                "orders": { "$sum": 1 }
            }},
            { "$sort": { "_id": 1 } }
        ];

        const results = await Order.aggregate(pipeline);

        // Fill in missing days with 0
        const dayMap = {};
        results.forEach(r => { dayMap[r._id] = r; });
        const days = [];
        for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            days.push({
                date: key,
                revenue: dayMap[key]?.revenue || 0,
                orders: dayMap[key]?.orders || 0,
            });
        }

        res.json({ data: days, pipeline });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── Sales by Category ─────────────────────────────────────────────────────────
app.get("/analytics/sales-by-category", async (req, res) => {
    try {
        const pipeline = [
            { "$match": { "status": "completed" } },
            { "$unwind": "$items" },
            { "$group": {
                "_id": "$items.category",
                "revenue": { "$sum": { "$multiply": ["$items.price", "$items.quantity"] } },
                "units": { "$sum": "$items.quantity" },
                "orders": { "$sum": 1 }
            }},
            { "$sort": { "revenue": -1 } }
        ];

        const results = await Order.aggregate(pipeline);
        res.json({ data: results, pipeline });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── Top 10 Products by Units Sold ─────────────────────────────────────────────
app.get("/analytics/top-products", async (req, res) => {
    try {
        const pipeline = [
            { "$match": { "status": "completed" } },
            { "$unwind": "$items" },
            { "$group": {
                "_id": "$items.productId",
                "name": { "$first": "$items.name" },
                "category": { "$first": "$items.category" },
                "units": { "$sum": "$items.quantity" },
                "revenue": { "$sum": { "$multiply": ["$items.price", "$items.quantity"] } }
            }},
            { "$sort": { "units": -1 } },
            { "$limit": 10 }
        ];

        const results = await Order.aggregate(pipeline);
        res.json({ data: results, pipeline });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── User Signups Over Time (last 30 days) ─────────────────────────────────────
app.get("/analytics/user-signups", async (req, res) => {
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const pipeline = [
            { "$match": { "createdAt": { "$gte": thirtyDaysAgo } } },
            { "$group": {
                "_id": { "$dateToString": { "format": "%Y-%m-%d", "date": "$createdAt" } },
                "signups": { "$sum": 1 }
            }},
            { "$sort": { "_id": 1 } }
        ];

        const results = await User.aggregate(pipeline);
        const dayMap = {};
        results.forEach(r => { dayMap[r._id] = r.signups; });

        const days = [];
        for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            days.push({ date: key, signups: dayMap[key] || 0 });
        }

        res.json({ data: days, pipeline });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── Cart Analysis (from users.cartData — real live cart state) ────────────────
app.get("/analytics/cart-analysis", async (req, res) => {
    try {
        const pipeline = [
            { "$project": { "cartItems": { "$objectToArray": "$cartData" } } },
            { "$unwind": "$cartItems" },
            { "$match": { "cartItems.v": { "$gt": 0 } } },
            { "$group": {
                "_id": { "$toInt": "$cartItems.k" },
                "totalQuantityInCarts": { "$sum": "$cartItems.v" },
                "usersWithItem": { "$sum": 1 }
            }},
            { "$sort": { "totalQuantityInCarts": -1 } },
            { "$limit": 10 }
        ];

        const results = await User.aggregate(pipeline);

        // Enrich with product name and category from catalog
        const enriched = results.map(r => {
            const product = PRODUCT_CATALOG.find(p => p.id === r._id);
            return {
                ...r,
                productName: product?.name || `Product #${r._id}`,
                category: product?.category || "unknown",
                price: product?.price || 0,
            };
        });

        res.json({ data: enriched, pipeline });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── Page Views by Product ─────────────────────────────────────────────────────
app.get("/analytics/pageviews", async (req, res) => {
    try {
        const pipeline = [
            { "$group": {
                "_id": "$productId",
                "views": { "$sum": 1 },
                "category": { "$first": "$category" }
            }},
            { "$sort": { "views": -1 } },
            { "$limit": 10 }
        ];

        const results = await PageView.aggregate(pipeline);
        const enriched = results.map(r => {
            const product = PRODUCT_CATALOG.find(p => p.id === r._id);
            return { ...r, productName: product?.name || `Product #${r._id}` };
        });
        res.json({ data: enriched, pipeline });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// ══════════════════════════════════════════════════════════════════════════════
// SEED ENDPOINT — Generates realistic historical data from the actual schema
// ══════════════════════════════════════════════════════════════════════════════
app.post("/analytics/seed", async (req, res) => {
    try {
        // Fetch existing user IDs
        const users = await User.find({}, '_id').lean();
        const userIds = users.map(u => u._id);

        // Clear existing seeded data
        await Order.deleteMany({});
        await PageView.deleteMany({});

        const orders = [];
        const pageViews = [];
        const NUM_ORDERS = 450;
        const NUM_VIEWS = 1200;

        // Generate orders across last 30 days
        for (let i = 0; i < NUM_ORDERS; i++) {
            const daysAgo = Math.floor(Math.random() * 30);
            const date = new Date();
            date.setDate(date.getDate() - daysAgo);
            // Add some intra-day variation
            date.setHours(Math.floor(Math.random() * 14) + 8);
            date.setMinutes(Math.floor(Math.random() * 60));

            // Weekends slightly busier
            const dayOfWeek = date.getDay();
            if (Math.random() < 0.15 && dayOfWeek !== 0 && dayOfWeek !== 6) continue;

            const numItems = Math.floor(Math.random() * 3) + 1;
            const items = [];
            const usedProducts = new Set();

            for (let j = 0; j < numItems; j++) {
                let product = pickWeightedProduct();
                // avoid duplicate product in same order
                let tries = 0;
                while (usedProducts.has(product.id) && tries < 10) {
                    product = pickWeightedProduct();
                    tries++;
                }
                usedProducts.add(product.id);

                const quantity = Math.floor(Math.random() * 3) + 1;
                items.push({
                    productId: product.id,
                    name: product.name,
                    category: product.category,
                    price: product.price,
                    quantity,
                });
            }

            const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
            const userId = userIds.length > 0 && Math.random() > 0.3
                ? userIds[Math.floor(Math.random() * userIds.length)]
                : null;

            orders.push({
                userId,
                items,
                total: Math.round(total * 100) / 100,
                status: "completed",
                createdAt: date,
                updatedAt: date,
            });
        }

        // Generate page view events
        for (let i = 0; i < NUM_VIEWS; i++) {
            const daysAgo = Math.floor(Math.random() * 30);
            const date = new Date();
            date.setDate(date.getDate() - daysAgo);
            date.setHours(Math.floor(Math.random() * 16) + 7);

            const product = pickWeightedProduct();
            const userId = userIds.length > 0 && Math.random() > 0.5
                ? userIds[Math.floor(Math.random() * userIds.length)]
                : null;

            pageViews.push({
                productId: product.id,
                category: product.category,
                userId,
                createdAt: date,
                updatedAt: date,
            });
        }

        // Bulk insert
        await Order.insertMany(orders);
        await PageView.insertMany(pageViews);

        res.json({
            success: true,
            seeded: {
                orders: orders.length,
                pageViews: pageViews.length,
            },
            message: `Seeded ${orders.length} orders and ${pageViews.length} page views over 30 days.`,
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});


// Server Start
app.listen(PORT, (err) => {
    if (!err) {
        console.log("Server Running on port " + PORT);
    } else {
        console.log("Error: " + err);
    }
});
