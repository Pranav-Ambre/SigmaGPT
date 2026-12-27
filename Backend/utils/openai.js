import "dotenv/config";

const getOpenAIAPIResponse = async (message) => {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: message }],
            },
          ],
        }),
      },
    );

    const data = await response.json();

    if (!response.ok) {
      const geminiError = data.error || {};

      const isQuotaError =
        response.status === 429 || geminiError.status === "RESOURCE_EXHAUSTED";

      if (isQuotaError) {
        const error = new Error("AI service usage limit reached.");

        error.statusCode = 429;
        error.code = "AI_LIMIT_REACHED";

        throw error;
      }

      console.error("Gemini API Error:", {
        status: response.status,
        message: geminiError.message,
      });

      const error = new Error("Unable to generate an AI response.");

      error.statusCode = 502;
      error.code = "AI_SERVICE_ERROR";

      throw error;
    }

    const generatedText = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("");

    if (!generatedText) {
      const error = new Error("Gemini returned an empty response.");

      error.statusCode = 502;
      error.code = "AI_SERVICE_ERROR";

      throw error;
    }

    return generatedText;
  } catch (err) {
    if (err.code === "AI_LIMIT_REACHED" || err.code === "AI_SERVICE_ERROR") {
      throw err;
    }

    console.error("Gemini Connection Error:", err.message);

    const error = new Error("Unable to connect to the AI service.");

    error.statusCode = 502;
    error.code = "AI_SERVICE_ERROR";

    throw error;
  }
};

export default getOpenAIAPIResponse;
