# Spatial IQ Test

A web-based spatial intelligence assessment tool that challenges users to identify 3D object rotations.

## Features

- 3D block-based objects rendered with Three.js
- Interactive rotation controls (X, Y, Z axes)
- 60-second timer with rotation penalties
- 6 comparison objects (2-4 are rotations of the primary)
- Instant feedback and scoring
- Progressive difficulty levels
- Fully browser-based (no backend required)

## How to Run

### Option 1: Using the Batch File (Windows)
1. Double-click `start-server.bat`
2. Wait for the server to start
3. Open your browser to `http://localhost:8000`

### Option 2: Manual Command
1. Open PowerShell/Command Prompt in this directory
2. Run: `python -m http.server 8000`
3. Open your browser to `http://localhost:8000`

### Option 3: Alternative Port
If port 8000 is busy, try:
```
python -m http.server 8001
```
Then access at `http://localhost:8001`

## How to Play

1. **Study the Primary Object**: The blue 3D object in the top section
2. **Rotate to Examine**: Use the X/Y/Z rotation controls (costs 10 seconds each)
3. **Select Objects**: Click on comparison objects (A-F) that are rotations of the primary
4. **Submit**: Click "Submit Answer" or wait for the timer to expire
5. **Get Feedback**: View results and try the next challenge

## Scoring

- **Correct Selection**: +1 point
- **Incorrect Selection**: -1 point
- **Missed Correct**: 0 points
- **Efficiency Bonus**: Quick, accurate responses
- **Level Up**: Score 70%+ to advance difficulty

## System Requirements

- Modern web browser with WebGL support
- Python 3.x (for local server)
- No additional dependencies required

## Technical Details

- **Frontend**: HTML5, CSS3, JavaScript
- **3D Rendering**: Three.js WebGL
- **No Backend**: Runs entirely client-side
- **Responsive**: Works on desktop, tablet, mobile

Enjoy testing your spatial intelligence!
