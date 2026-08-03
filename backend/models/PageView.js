import mongoose from "mongoose";

const pageViewSchema = new mongoose.Schema(
    {
        productId: { type: Number, required: true },
        category: { type: String, required: true },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: false, // null for anonymous/guest views
        },
    },
    { timestamps: true }
);

const PageView = mongoose.model("PageView", pageViewSchema);
export default PageView;
