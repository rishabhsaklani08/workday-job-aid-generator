<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/fa4ed806-39af-4a82-b078-dff49e7b75f0

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Configure your `GEMINI_API_KEY`:
   - In **AI Studio**: Go to **Settings > Secrets** and add `GEMINI_API_KEY`.
   - **Locally**: Create a `.env` file and add `GEMINI_API_KEY=your_key_here`.
3. Run the app:
   `npm run dev`
