# DoodleDone: The Last-Minute Life Saver 📝✨

DoodleDone is a highly interactive, responsive, and beautifully designed notebook-themed AI productivity companion. It was built as a solution for the **Vibe2Ship** Hackathon, answering **Problem Statement 1: The Last-Minute Life Saver**.

---

## 🎨 Design Theme & Core UX
- **School Notebook Theme**: Aesthetic warm paper background with faint blue grids, red margins, binders, crayon-sketched buttons, sticky notes, and paperclip toggles.
- **Micro-interactions**: 
  - Click binder rings to hear scratch sounds.
  - Click the coffee stain to see its shape morph dynamically.
  - Click anywhere on the screen to spawn randomized hand-drawn doodles (stars, hearts, smiley faces, swirls) that fade out automatically.
  - Complete tasks to run an organic hand-sketched line-strike-through animation over the task lines.
- **The "Doodle" Companion**: An interactive ink-blot character who watches your cursor, reacts to your biometrics, sleeps when you are idle, and cracks jokes when you add, complete, or postpone tasks.

---

## 🚀 Key Features
1. **Interactive Task Sheet**: Add tasks, select duration, set deadline, and watch your **Panic Index** calculate live based on task load and proximity to deadlines.
2. **Wearable Biometrics Sync**: An interactive Apple Watch simulation widget tracking Heart Rate (BPM) and Stress level. Pressing the "Simulate Stress Spike" triggers an alert where Doodle steps in, blocks stressful tasks, and suggests healthy rescheduling.
3. **Kitchen Pomodoro Timer**: A physical kitchen timer widget. Grab and rotate the dial to set your focus duration, listen to the mechanical click, and watch Doodle celebrate when the alarm rings.
4. **Interactive Habit Doodle Tracker**: A grid on a yellow sticky note where you click dates to mark pencil "X"s.
5. **Voice Assist**: Built-in speech recognition (Web Speech API). Click the microphone, speak a command (e.g. *"remind me to complete coding at 9 PM"*), and watch the task get parsed and written automatically.
6. **Emergency Panic Solver**: Running late? Click the big red crayon button to run a custom salvage algorithm that structures your day into a manageable, hour-by-hour visual schedule.
7. **Google Gemini Integration**: Put your Gemini API Key in the settings block to replace the local rule engine with a fully functional, custom-prompted Gemini AI chatbot.

---

## 💻 How to Run Locally

You can open this project directly in your browser without any compile steps:
1. Open the project folder on your computer.
2. Double-click [index.html](file:///C:/Users/HP/.gemini/antigravity/scratch/doodledone/index.html) to run it instantly in Chrome, Edge, or Firefox!
3. Alternatively, run a simple local server using Python or Node:
   ```bash
   npx http-server .
   # or
   python -m http-server 8000
   ```

---

## ☁️ How to Deploy to Google Cloud (Firebase Hosting)

To fulfill the Google Cloud deployment requirement:
1. Install the Firebase CLI (ensure you have Node.js installed):
   ```bash
   npm install -g firebase-tools
   ```
2. Log in to your Google Account:
   ```bash
   firebase login
   ```
3. Initialize the project (select your project ID and choose Hosting):
   ```bash
   firebase init hosting
   ```
   *Note: When asked about the public directory, specify `.` (current directory), and type `No` to overwriting `index.html`.*
4. Deploy the application:
   ```bash
   firebase deploy
   ```
5. Firebase will provide you with a hosted link (e.g. `https://your-project.web.app`) to submit to the BlockseBlock platform!
