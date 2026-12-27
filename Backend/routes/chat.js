import express from "express";
import Thread from "../models/Thread.js";
import authMiddleware from "../middleware/authMiddleware.js";
import getOpenAIAPIResponse from "../utils/openai.js";
import { doubleCsrfProtection } from "../middleware/csrfMiddleware.js";

const router = express.Router();

// Protect every route
router.use(authMiddleware);

// ===============================
// GET ALL USER THREADS
// ===============================

router.get("/thread", async (req, res) => {
  try {
    const threads = await Thread.find({
      user: req.user.id,
    }).sort({ updatedAt: -1 });

    return res.status(200).json(threads);
  } catch (error) {
    console.error("Fetch threads error:", error.message);

    return res.status(500).json({
      success: false,
      error: "Failed to fetch threads",
    });
  }
});

// ===============================
// GET SINGLE THREAD
// ===============================

router.get("/thread/:threadId", async (req, res) => {
  try {
    const thread = await Thread.findOne({
      threadId: req.params.threadId,
      user: req.user.id,
    });

    if (!thread) {
      return res.status(404).json({
        success: false,
        error: "Thread not found",
      });
    }

    return res.status(200).json(thread.messages);
  } catch (error) {
    console.error("Fetch chat error:", error.message);

    return res.status(500).json({
      success: false,
      error: "Failed to fetch chat",
    });
  }
});

// ===============================
// DELETE THREAD
// ===============================

router.delete("/thread/:threadId", doubleCsrfProtection, async (req, res) => {
  try {
    const deletedThread = await Thread.findOneAndDelete({
      threadId: req.params.threadId,
      user: req.user.id,
    });

    if (!deletedThread) {
      return res.status(404).json({
        success: false,
        error: "Thread not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Thread deleted successfully",
    });
  } catch (error) {
    console.error("Delete thread error:", error.message);

    return res.status(500).json({
      success: false,
      error: "Failed to delete thread",
    });
  }
});

// ===============================
// CHAT API
// ===============================

router.post("/chat", doubleCsrfProtection, async (req, res) => {
  const { threadId, message } = req.body;

  // Validate input
  if (typeof threadId !== "string" || typeof message !== "string") {
    return res.status(400).json({
      success: false,
      error: "Thread ID and message must be strings",
    });
  }

  const normalizedThreadId = threadId.trim();
  const normalizedMessage = message.trim();

  if (normalizedThreadId.length === 0 || normalizedThreadId.length > 100) {
    return res.status(400).json({
      success: false,
      error: "Invalid thread ID",
    });
  }

  if (normalizedMessage.length === 0 || normalizedMessage.length > 10000) {
    return res.status(400).json({
      success: false,
      error: "Message must contain between 1 and 10000 characters",
    });
  }

  try {
    let thread = await Thread.findOne({
      threadId: normalizedThreadId,
      user: req.user.id,
    });

    if (!thread) {
      thread = new Thread({
        threadId: normalizedThreadId,
        user: req.user.id,
        title: normalizedMessage.slice(0, 100),
        messages: [
          {
            role: "user",
            content: normalizedMessage,
          },
        ],
      });
    } else {
      thread.messages.push({
        role: "user",
        content: normalizedMessage,
      });
    }

    // Generate AI response
    const assistantReply = await getOpenAIAPIResponse(normalizedMessage);

    thread.messages.push({
      role: "assistant",
      content: assistantReply,
    });

    thread.updatedAt = new Date();

    await thread.save();

    return res.status(200).json({
      success: true,
      reply: assistantReply,
    });
  } catch (error) {
    // Gemini quota exceeded
    if (error.code === "AI_LIMIT_REACHED") {
      return res.status(429).json({
        success: false,
        code: "AI_LIMIT_REACHED",
        message: "AI service usage limit reached.",
      });
    }

    // Other AI service failures
    if (error.code === "AI_SERVICE_ERROR") {
      return res.status(502).json({
        success: false,
        code: "AI_SERVICE_ERROR",
        message: "AI service is temporarily unavailable.",
      });
    }

    console.error("Chat API error:", error.message);

    return res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Something went wrong.",
    });
  }
});

export default router;
