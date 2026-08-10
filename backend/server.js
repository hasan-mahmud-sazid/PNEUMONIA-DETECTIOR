const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
const debugLog = (msg) => {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    fs.appendFileSync("./suggestion_debug.log", line);
  } catch (e) {
    console.error("log write failed", e.message);
  }
};
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const axios = require("axios");
const FormData = require("form-data");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

// Multer - image memory mein store karo
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Gemini setup
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// ✅ Health check
app.get("/health", (req, res) => {
  res.json({ status: "Node backend is running!" });
});

// ✅ Main predict route
app.post("/api/predict", upload.single("image"), async (req, res) => {
  try {
    console.log("[predict] /api/predict called");
    // Step 1: Image ko Flask ML API pe bhejo
    const formData = new FormData();
    formData.append("image", req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });

    const mlBaseUrl = process.env.ML_API_URL || "http://localhost:5001";
    const mlResponse = await axios.post(`${mlBaseUrl}/predict`, formData, {
      headers: formData.getHeaders(),
    });

    const { result, confidence } = mlResponse.data;

    // Step 2: If Pneumonia Detected, give Suggestion
    let suggestions = null;

    if (result === "PNEUMONIA") {
      suggestions = `1. WHAT IS PNEUMONIA:
Pneumonia is an infection of the lungs that can make breathing difficult. It can be caused by bacteria, viruses, or fungi.

2. IMMEDIATE STEPS:
- See a doctor as soon as possible
- Get plenty of rest and avoid excessive physical activity
- Do not take any medicine without consulting a doctor

3. PRECAUTIONS:
- Wear a mask to help prevent spreading the infection to others
- Drink plenty of water and stay hydrated
- Stop smoking completely
- Avoid excessive cold and anything that worsens your symptoms
- Wash your hands regularly

4. COMMON MEDICINES (Doctor consultation is necessary before taking any medicine):
- Antibiotics: Amoxicillin, Azithromycin
- For fever: Paracetamol
- For cough: Dextromethorphan

5. HOME CARE:
- Gargle with warm water
- Take steam if it helps relieve congestion
- Sleep with your head slightly elevated rather than lying completely flat
- Keep the room well ventilated with fresh air
- Eat light, nutritious foods such as soup, lentils, and khichdi

6. WHEN TO SEE A DOCTOR - WARNING SIGNS:
Seek urgent medical attention if you experience:
- Severe difficulty breathing
- Lips or fingernails turning blue
- Fever above 103°F (39.4°C)
- Severe chest pain
- Confusion, fainting, or loss of consciousness
`;

      console.log(
        "[predict] result=PNEUMONIA — sending suggestions (length:",
        suggestions.length,
        ")",
      );
      debugLog("result=PNEUMONIA — suggestions length=" + suggestions.length);
    }

    // Step 3: Response
    console.log("[predict] sending response", { result, confidence });
    res.json({
      result,
      confidence,
      suggestions,
    });
  } catch (error) {
    console.error("Error:", error.message);
    res.status(500).json({ error: "Kuch gadbad ho gayi!" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Node backend running on port ${PORT}`);
});
