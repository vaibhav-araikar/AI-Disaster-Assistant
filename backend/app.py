import os
from flask import Flask, request, jsonify
from PIL import Image
import google.generativeai as genai

app = Flask(__name__)

# --- AI Model Configuration ---
# NOTE: It's highly recommended to use environment variables for security.
# This hardcoded key is for demonstration based on your request.
API_KEY = "AIzaSyBcC9cHgFM02sAlZjNSXhHQBSkCl04L7qA" # Remember to change this key

try:
    genai.configure(api_key=API_KEY)
    model = genai.GenerativeModel('gemini-1.5-flash')
except Exception as e:
    print(f"Error configuring Generative AI: {e}")
    model = None

# --- Flask Routes ---

@app.route("/ask", methods=["POST"])
def ask():
    if not model:
        return jsonify({"reply": "Error: AI model is not configured. Check API key."}), 500

    data = request.json
    user_msg = data.get("message", "")
    # Get the language code sent from the frontend (e.g., 'hi-IN')
    lang_code = data.get("language", "en-IN")

    # Map language codes to full names for a clearer instruction
    lang_map = {
        "en-IN": "English",
        "hi-IN": "Hindi (हिन्दी)",
        "mr-IN": "Marathi (मराठी)",
        "bn-IN": "Bengali (বাংলা)",
        "te-IN": "Telugu (తెలుగు)"
    }
    lang_name = lang_map.get(lang_code, "English")

    # Create a dynamic, forceful instruction for the AI
    instruction_prompt = f"You are a helpful AI assistant. Your entire response MUST be in the following language: {lang_name}. Do not use any other language or script."

    if not user_msg:
        return jsonify({"reply": "Please provide a message."}), 400

    # Combine the instruction with the user's message
    final_prompt = f"{instruction_prompt}\n\nUser Question: {user_msg}"

    try:
        response = model.generate_content(final_prompt)
        reply = response.text
    except Exception as e:
        print(f"Error during AI generation: {e}")
        reply = "Sorry, I encountered an error while processing your request."

    return jsonify({"reply": reply})


@app.route("/analyze-photo", methods=["POST"])
def analyze_photo():
    if not model:
        return jsonify({"result": "Error: AI model is not configured. Check API key."}), 500

    if 'photo' not in request.files:
        return jsonify({"result": "No photo provided."}), 400

    file = request.files["photo"]
    try:
        img = Image.open(file.stream)
    except Exception as e:
        return jsonify({"result": f"Error opening image: {e}"}), 400

    prompt = "Analyze this image for any signs of a natural disaster (like a flood, fire, earthquake damage, or cyclone). Provide a brief description of what you see and list critical, step-by-step safety instructions relevant to the scene. If no disaster is visible, state that clearly."

    try:
        response = model.generate_content([prompt, img])
        reply = response.text
    except Exception as e:
        print(f"Error during AI vision analysis: {e}")
        reply = "Sorry, I encountered an error while analyzing the photo."

    return jsonify({"analysis": reply})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)