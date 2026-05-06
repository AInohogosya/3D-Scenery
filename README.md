# 3D Face Tracking Cube

A web application that uses webcam face tracking to control the viewing angle of a 3D cube, creating a hologram-like effect where the object appears to be present in the room.

## Features

- **Real-time Face Detection**: Uses MediaPipe for accurate face tracking
- **3D Rendering**: Three.js powered 3D cube with wireframe overlay
- **Perspective Control**: The cube rotates based on your head position
- **Adjustable Sensitivity**: Control how responsive the cube is to movement
- **Smooth Animations**: Interpolated rotations for natural movement

## How to Use

1. **Open the Application**: Open `index.html` in a modern web browser (Chrome, Firefox, Safari, Edge)
2. **Start Webcam**: Click the "Start Webcam" button
3. **Allow Camera Access**: Grant permission when prompted
4. **Move Your Head**: Move left/right and up/down to control the cube rotation
5. **Adjust Sensitivity**: Use the sensitivity slider to fine-tune responsiveness
6. **Reset View**: Click "Reset View" to return the cube to its original position

## Technical Details

### Libraries Used
- **Three.js**: 3D graphics rendering
- **MediaPipe**: Face detection and tracking
- **Camera Utils**: MediaPipe camera utilities

### How It Works

1. **Face Detection**: MediaPipe detects your face position in real-time
2. **Position Mapping**: Face position is mapped to rotation angles
3. **3D Rendering**: Three.js renders the cube with the calculated rotation
4. **Smooth Interpolation**: Movement is smoothed for natural-looking motion

### Face Position to Rotation Mapping
- **Horizontal Movement** (left/right) → Y-axis rotation
- **Vertical Movement** (up/down) → X-axis rotation
- **Sensitivity Multiplier**: Adjustable via the UI slider

## Browser Compatibility

This application requires:
- WebRTC support (for webcam access)
- WebGL support (for 3D rendering)
- Modern JavaScript (ES6+)

Tested on:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Performance Tips

- Use a well-lit environment for better face detection
- Keep your face within the webcam frame
- Reduce sensitivity if the cube feels too responsive
- Close other browser tabs for better performance

## Troubleshooting

**Camera not working?**
- Check browser permissions
- Ensure no other app is using the camera
- Try refreshing the page

**Face detection not working?**
- Ensure good lighting
- Face the camera directly
- Check if your browser supports MediaPipe

**Performance issues?**
- Lower the sensitivity
- Close other applications
- Try a different browser

## File Structure

```
├── index.html          # Main HTML file
├── app.js             # Main application logic
└── README.md          # This file
```

## Development

The application is built with vanilla JavaScript and can be easily extended:
- Replace the cube with other 3D models
- Add multiple objects
- Implement different interaction modes
- Add sound effects or visual feedback

## License

This project is open source and available under the MIT License.
