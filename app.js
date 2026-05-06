class FaceTracking3D {
    constructor() {
        this.video = document.getElementById('webcam');
        this.canvas = document.getElementById('canvas');
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.resetBtn = document.getElementById('resetBtn');
        this.status = document.getElementById('status');
        this.sensitivitySlider = document.getElementById('sensitivity');
        this.sensitivityValue = document.getElementById('sensitivityValue');
        this.faceLight = document.getElementById('faceLight');
        this.faceStatusText = document.getElementById('faceStatus');
        this.debugValues = document.getElementById('debugValues');
        this.toggleControlsBtn = document.getElementById('toggleControls');
        this.controlsPanel = document.getElementById('controls');
        this.controlsVisible = true;
        
        // North orientation properties
        this.northOrientationBtn = null;
        this.isNorthOriented = false;
        this.compassHeading = 0;
        this.northOffset = 0;
        this.hasCompassSensor = false;
        this.manualNorthAngle = 0;
        this.isDraggingNorth = false;
        
        if (!this.video || !this.canvas || !this.startBtn) {
            console.error('Required DOM elements not found');
            return;
        }
        
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.cube = null;
        this.faceMesh = null;
        this.cameraStream = null;
        this.isTracking = false;
        this.sensitivity = 1.0;
        
        // Head pose and position
        this.headYaw = 0;
        this.headPitch = 0;
        this.headRoll = 0;
        this.targetYaw = 0;
        this.targetPitch = 0;
        this.targetRoll = 0;
        
        // 3D position tracking
        this.headX = 0;
        this.headY = 0;
        this.headZ = 0;
        this.targetHeadX = 0;
        this.targetHeadY = 0;
        this.targetHeadZ = 0;
        
        // Cube position and velocity for physics-based movement
        this.cubePosition = new THREE.Vector3(0, 0, 0);
        this.cubeVelocity = new THREE.Vector3(0, 0, 0);
        this.cubeRotation = new THREE.Euler(0, 0, 0);
        this.cubeAngularVelocity = new THREE.Vector3(0, 0, 0);
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.setupThreeJS();
        this.animate();
    }
    
    setupEventListeners() {
        this.startBtn.addEventListener('click', () => this.startWebcam());
        this.stopBtn.addEventListener('click', () => this.stopWebcam());
        this.resetBtn.addEventListener('click', () => this.resetView());
        
        this.sensitivitySlider.addEventListener('input', (e) => {
            this.sensitivity = parseFloat(e.target.value);
            this.sensitivityValue.textContent = this.sensitivity.toFixed(1);
        });
        
        // Setup toggle controls
        if (this.toggleControlsBtn) {
            this.toggleControlsBtn.addEventListener('click', () => this.toggleControls());
        }
        
        // Setup north orientation button
        this.northOrientationBtn = document.getElementById('northOrientationBtn');
        if (this.northOrientationBtn) {
            this.northOrientationBtn.addEventListener('click', () => this.toggleNorthOrientation());
        }
        
        // Setup device orientation listener
        this.setupDeviceOrientation();
        
        // Setup keyboard shortcuts
        this.setupKeyboardShortcuts();
        
        // Setup mouse fallback for desktop
        this.setupMouseFallback();
    }
    
    setupThreeJS() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a2e);
        
        // Camera setup - wider FOV for more natural perspective
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 0, 5);
        
        // Renderer setup with shadow map enabled
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: this.canvas, 
            antialias: true,
            alpha: true 
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        
        // Lighting setup with shadows
        const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
        this.scene.add(ambientLight);
        
        // Main directional light with shadows
        const mainLight = new THREE.DirectionalLight(0xffffff, 1.0);
        mainLight.position.set(5, 10, 7);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 50;
        mainLight.shadow.camera.left = -10;
        mainLight.shadow.camera.right = 10;
        mainLight.shadow.camera.top = 10;
        mainLight.shadow.camera.bottom = -10;
        mainLight.shadow.bias = -0.0001;
        this.scene.add(mainLight);
        
        // Fill light
        const fillLight = new THREE.DirectionalLight(0x8888ff, 0.3);
        fillLight.position.set(-5, 5, 5);
        this.scene.add(fillLight);
        
        // Rim light for edge definition
        const rimLight = new THREE.DirectionalLight(0xffaa00, 0.4);
        rimLight.position.set(0, -5, -5);
        this.scene.add(rimLight);
        
        // Create floor plane for spatial reference
        const floorGeometry = new THREE.PlaneGeometry(20, 20);
        const floorMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x2a2a3e,
            roughness: 0.8,
            metalness: 0.2
        });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -2;
        floor.receiveShadow = true;
        this.scene.add(floor);
        
        // Add grid helper for spatial reference
        const gridHelper = new THREE.GridHelper(20, 20, 0x444466, 0x333355);
        gridHelper.position.y = -1.99;
        this.scene.add(gridHelper);
        
        // Create cube with realistic material - each face has different color for depth perception
        const geometry = new THREE.BoxGeometry(2, 2, 2);
        const materials = [
            new THREE.MeshStandardMaterial({ color: 0xe74c3c, roughness: 0.4, metalness: 0.3 }), // Right
            new THREE.MeshStandardMaterial({ color: 0x3498db, roughness: 0.4, metalness: 0.3 }), // Left
            new THREE.MeshStandardMaterial({ color: 0x2ecc71, roughness: 0.4, metalness: 0.3 }), // Top
            new THREE.MeshStandardMaterial({ color: 0xf39c12, roughness: 0.4, metalness: 0.3 }), // Bottom
            new THREE.MeshStandardMaterial({ color: 0x9b59b6, roughness: 0.4, metalness: 0.3 }), // Front
            new THREE.MeshStandardMaterial({ color: 0x1abc9c, roughness: 0.4, metalness: 0.3 })  // Back
        ];
        this.cube = new THREE.Mesh(geometry, materials);
        this.cube.castShadow = true;
        this.cube.receiveShadow = true;
        this.cube.position.set(0, 0, 0); // Fixed position in 3D space
        this.scene.add(this.cube);
        
        // Add edges for better depth perception
        const edgesGeometry = new THREE.EdgesGeometry(geometry);
        const edgesMaterial = new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2 });
        const edges = new THREE.LineSegments(edgesGeometry, edgesMaterial);
        this.cube.add(edges);
        
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    async startWebcam() {
        try {
            this.updateStatus('Requesting webcam access...', 'loading');
            
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    width: 640, 
                    height: 480,
                    facingMode: 'user'
                } 
            });
            
            this.video.srcObject = stream;
            this.cameraStream = stream;
            
            this.updateStatus('Webcam started. Waiting for video...', 'loading');
            
            // Wait for video to be ready
            await new Promise((resolve) => {
                this.video.onloadedmetadata = () => {
                    console.log('Video metadata loaded');
                    console.log('Video dimensions:', this.video.videoWidth, 'x', this.video.videoHeight);
                    resolve();
                };
            });
            
            // Wait a bit more for video to start playing
            await new Promise(resolve => setTimeout(resolve, 500));
            
            this.updateStatus('Initializing face mesh...', 'loading');
            
            await this.setupFaceMesh();
            
            this.startBtn.disabled = true;
            this.stopBtn.disabled = false;
            this.isTracking = true;
            
            // Set initial face indicator state
            if (this.faceLight) {
                this.faceLight.style.background = '#ffc107';
            }
            if (this.faceStatusText) {
                this.faceStatusText.textContent = 'Detecting face...';
            }
            
        } catch (error) {
            console.error('Error accessing webcam:', error);
            this.updateStatus('Failed to access webcam: ' + error.message, 'error');
        }
    }
    
    async setupFaceMesh() {
        console.log('Setting up face mesh...');
        
        try {
            if (typeof FaceMesh === 'undefined') {
                throw new Error('MediaPipe FaceMesh library not loaded. Check your internet connection.');
            }
            
            this.faceMesh = new FaceMesh({
                locateFile: (file) => {
                    return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
                }
            });
            
            this.faceMesh.setOptions({
                maxNumFaces: 1,
                refineLandmarks: true,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });
            
            this.faceMesh.onResults((results) => this.onFaceMeshResults(results));
            
            console.log('Face mesh initialized successfully');
            this.updateStatus('Face mesh ready! Move your head to view the cube from different angles.', 'success');
            
        } catch (error) {
            console.error('Face mesh setup error:', error);
            this.updateStatus('Face mesh error: ' + error.message, 'error');
            return;
        }
        
        const detect = async () => {
            if (this.isTracking && this.video.readyState === 4) {
                try {
                    await this.faceMesh.send({ image: this.video });
                } catch (error) {
                    console.error('Detection error:', error);
                }
            }
            requestAnimationFrame(detect);
        };
        detect();
    }
    
    calculateHeadPose(landmarks) {
        // Key facial landmarks for head pose estimation
        const noseTip = landmarks[1];
        const leftEye = landmarks[33];
        const rightEye = landmarks[263];
        const leftMouth = landmarks[61];
        const rightMouth = landmarks[291];
        const chin = landmarks[152];
        const forehead = landmarks[10];
        
        console.log('Key landmarks:', {
            nose: { x: noseTip.x.toFixed(3), y: noseTip.y.toFixed(3) },
            leftEye: { x: leftEye.x.toFixed(3), y: leftEye.y.toFixed(3) },
            rightEye: { x: rightEye.x.toFixed(3), y: rightEye.y.toFixed(3) }
        });
        
        // Calculate 3D head position based on face size and position
        // Face size indicates distance from camera (Z)
        const faceWidth = Math.abs(rightEye.x - leftEye.x);
        const faceHeight = chin.y - forehead.y;
        const faceSize = (faceWidth + faceHeight) / 2;
        
        console.log('Face dimensions:', { width: faceWidth.toFixed(3), height: faceHeight.toFixed(3), size: faceSize.toFixed(3) });
        
        // Estimate Z depth from face size (closer = larger face)
        const estimatedZ = (0.5 - faceSize) * 10;
        
        // Calculate X and Y position from face center
        const faceCenterX = (leftEye.x + rightEye.x + leftMouth.x + rightMouth.x) / 4;
        const faceCenterY = (forehead.y + chin.y) / 2;
        
        const headX = (faceCenterX - 0.5) * 8;
        const headY = (faceCenterY - 0.5) * -6;
        const headZ = estimatedZ * 2;
        
        // Calculate yaw (horizontal rotation) using eye and mouth horizontal positions
        const eyeCenterX = (leftEye.x + rightEye.x) / 2;
        const mouthCenterX = (leftMouth.x + rightMouth.x) / 2;
        const faceCenterForYaw = (eyeCenterX + mouthCenterX) / 2;
        
        // Calculate pitch (vertical rotation) using vertical face landmarks
        const noseY = noseTip.y;
        const faceCenterYForPitch = (forehead.y + chin.y) / 2;
        
        // Calculate roll (tilt) using eye positions
        const eyeDx = rightEye.x - leftEye.x;
        const eyeDy = rightEye.y - leftEye.y;
        const roll = Math.atan2(eyeDy, eyeDx);
        
        // Calculate yaw based on horizontal deviation from center
        const yaw = (noseTip.x - faceCenterForYaw) * 8;
        
        // Calculate pitch based on nose position relative to face center
        const pitch = (noseTip.y - faceCenterYForPitch) * 8;
        
        return {
            yaw: yaw * this.sensitivity,
            pitch: pitch * this.sensitivity,
            roll: roll * this.sensitivity,
            x: headX * this.sensitivity,
            y: headY * this.sensitivity,
            z: headZ * this.sensitivity
        };
    }
    
    onFaceMeshResults(results) {
        console.log('Face mesh results:', results.multiFaceLandmarks ? results.multiFaceLandmarks.length : 0, 'faces');
        
        if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            if (this.faceLight) {
                this.faceLight.style.background = '#28a745';
            }
            if (this.faceStatusText) {
                this.faceStatusText.textContent = 'Face detected! Move your head';
            }
            
            const landmarks = results.multiFaceLandmarks[0];
            const headPose = this.calculateHeadPose(landmarks);
            
            console.log('Head pose calculated:', headPose);
            
            // Invert for mirror effect
            this.targetYaw = -headPose.yaw;
            this.targetPitch = headPose.pitch;
            this.targetRoll = -headPose.roll;
            this.targetHeadX = -headPose.x;
            this.targetHeadY = headPose.y;
            this.targetHeadZ = headPose.z;
            
            console.log('Target values:', {
                yaw: this.targetYaw.toFixed(3),
                pitch: this.targetPitch.toFixed(3),
                roll: this.targetRoll.toFixed(3),
                x: this.targetHeadX.toFixed(3),
                y: this.targetHeadY.toFixed(3),
                z: this.targetHeadZ.toFixed(3)
            });
            
            // Update debug display on screen
            if (this.debugValues) {
                this.debugValues.innerHTML = `
                    X: ${this.targetHeadX.toFixed(3)}<br>
                    Y: ${this.targetHeadY.toFixed(3)}<br>
                    Z: ${this.targetHeadZ.toFixed(3)}<br>
                    Yaw: ${this.targetYaw.toFixed(3)}<br>
                    Pitch: ${this.targetPitch.toFixed(3)}<br>
                    Roll: ${this.targetRoll.toFixed(3)}
                `;
            }
            
        } else {
            if (this.faceLight) {
                this.faceLight.style.background = '#dc3545';
            }
            if (this.faceStatusText) {
                this.faceStatusText.textContent = 'No face detected - look at camera';
            }
        }
    }
    
    stopWebcam() {
        this.isTracking = false;
        
        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => track.stop());
            this.cameraStream = null;
        }
        
        this.video.srcObject = null;
        
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        
        this.updateStatus('Webcam stopped', '');
    }
    
    resetView() {
        this.targetYaw = 0;
        this.targetPitch = 0;
        this.targetRoll = 0;
        this.headYaw = 0;
        this.headPitch = 0;
        this.headRoll = 0;
        
        this.targetHeadX = 0;
        this.targetHeadY = 0;
        this.targetHeadZ = 0;
        this.headX = 0;
        this.headY = 0;
        this.headZ = 0;
        
        this.cubePosition.set(0, 0, 0);
        this.cubeVelocity.set(0, 0, 0);
        this.cubeRotation.set(0, 0, 0);
        this.cubeAngularVelocity.set(0, 0, 0);
        
        this.updateStatus('View reset', 'success');
    }
    
    toggleControls() {
        this.controlsVisible = !this.controlsVisible;
        
        if (this.controlsPanel) {
            if (this.controlsVisible) {
                this.controlsPanel.classList.remove('hidden');
                this.toggleControlsBtn.textContent = 'Hide Controls';
                this.toggleControlsBtn.style.left = '10px';
            } else {
                this.controlsPanel.classList.add('hidden');
                this.toggleControlsBtn.textContent = 'Show Controls';
                this.toggleControlsBtn.style.left = '10px';
            }
        }
    }
    
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // H key to toggle controls
            if (e.key === 'h' || e.key === 'H') {
                this.toggleControls();
            }
        });
    }
    
    setupDeviceOrientation() {
        console.log('Setting up device orientation...');
        
        if (window.DeviceOrientationEvent) {
            console.log('DeviceOrientationEvent is supported');
            
            window.addEventListener('deviceorientation', (event) => {
                console.log('Device orientation event:', {
                    alpha: event.alpha,
                    beta: event.beta,
                    gamma: event.gamma,
                    absolute: event.absolute
                });
                
                if (event.alpha !== null) {
                    // alpha is the compass heading (0-360 degrees)
                    this.compassHeading = event.alpha;
                    this.hasCompassSensor = true;
                    
                    // Update debug info with compass heading
                    if (this.debugValues && this.isNorthOriented) {
                        const currentDebug = this.debugValues.innerHTML;
                        this.debugValues.innerHTML = currentDebug + `<br>Compass: ${this.compassHeading.toFixed(1)}°`;
                    }
                    
                    if (this.isNorthOriented) {
                        // Apply north orientation to cube
                        this.applyNorthOrientation();
                    }
                } else {
                    console.log('No compass data available');
                }
            });
        } else {
            console.log('DeviceOrientationEvent not supported');
        }
    }
    
    setupMouseFallback() {
        // Add mouse drag functionality for manual north orientation
        this.canvas.addEventListener('mousedown', (e) => {
            if (this.isNorthOriented && !this.hasCompassSensor) {
                this.isDraggingNorth = true;
                this.canvas.style.cursor = 'grabbing';
            }
        });
        
        this.canvas.addEventListener('mousemove', (e) => {
            if (this.isDraggingNorth && this.isNorthOriented && !this.hasCompassSensor) {
                // Calculate angle based on mouse position
                const rect = this.canvas.getBoundingClientRect();
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                
                // Calculate angle from center to mouse position
                const angle = Math.atan2(mouseY - centerY, mouseX - centerX);
                this.manualNorthAngle = angle;
                
                if (this.isNorthOriented) {
                    this.applyNorthOrientation();
                }
            }
        });
        
        this.canvas.addEventListener('mouseup', () => {
            if (this.isDraggingNorth) {
                this.isDraggingNorth = false;
                this.canvas.style.cursor = 'default';
            }
        });
        
        this.canvas.addEventListener('mouseleave', () => {
            if (this.isDraggingNorth) {
                this.isDraggingNorth = false;
                this.canvas.style.cursor = 'default';
            }
        });
    }
    
    async toggleNorthOrientation() {
        if (!this.isNorthOriented) {
            console.log('Enabling north orientation...');
            
            // Check if we have compass sensor
            if (!this.hasCompassSensor) {
                console.log('No compass sensor detected, using manual mode');
                this.updateStatus('North orientation enabled - Drag on canvas to set north direction', 'success');
                this.canvas.style.cursor = 'grab';
            } else {
                // Request permission for iOS devices
                if (typeof DeviceOrientationEvent !== 'undefined' && 
                    typeof DeviceOrientationEvent.requestPermission === 'function') {
                    try {
                        console.log('Requesting iOS permission...');
                        const permission = await DeviceOrientationEvent.requestPermission();
                        if (permission !== 'granted') {
                            this.updateStatus('Device orientation permission denied', 'error');
                            return;
                        }
                    } catch (error) {
                        this.updateStatus('Failed to request orientation permission: ' + error.message, 'error');
                        return;
                    }
                }
                
                // Check if we have compass data
                if (this.compassHeading === 0) {
                    console.log('No compass data available yet, waiting...');
                    // Wait a bit and check again
                    setTimeout(() => {
                        if (this.compassHeading === 0) {
                            this.updateStatus('No compass data available - device may not have orientation sensors', 'error');
                            return;
                        }
                    }, 2000);
                }
                
                this.updateStatus('North orientation enabled - Cube faces true north', 'success');
            }
            
            this.isNorthOriented = true;
            
            // Store initial reference
            if (this.hasCompassSensor) {
                this.northOffset = -this.compassHeading;
            } else {
                this.manualNorthAngle = 0;
            }
            
            console.log('North orientation enabled:', {
                hasCompassSensor: this.hasCompassSensor,
                compassHeading: this.compassHeading,
                northOffset: this.northOffset,
                manualNorthAngle: this.manualNorthAngle
            });
            
            if (this.northOrientationBtn) {
                this.northOrientationBtn.textContent = 'Disable North Orientation';
                this.northOrientationBtn.style.background = '#28a745';
            }
        } else {
            this.isNorthOriented = false;
            this.northOffset = 0;
            this.manualNorthAngle = 0;
            
            // Reset cube rotation
            if (this.cube) {
                this.cube.rotation.z = 0;
            }
            
            // Reset cursor
            this.canvas.style.cursor = 'default';
            
            console.log('North orientation disabled');
            this.updateStatus('North orientation disabled', '');
            
            if (this.northOrientationBtn) {
                this.northOrientationBtn.textContent = 'Orient to North';
                this.northOrientationBtn.style.background = '#007bff';
            }
        }
    }
    
    applyNorthOrientation() {
        let northRotation;
        
        if (this.hasCompassSensor) {
            // Use compass sensor data
            northRotation = -(this.compassHeading + this.northOffset) * Math.PI / 180;
            
            console.log('Applying north orientation (compass):', {
                compassHeading: this.compassHeading,
                northOffset: this.northOffset,
                northRotation: northRotation * 180 / Math.PI
            });
        } else {
            // Use manual mouse control
            northRotation = this.manualNorthAngle;
            
            console.log('Applying north orientation (manual):', {
                manualNorthAngle: this.manualNorthAngle * 180 / Math.PI,
                northRotation: northRotation * 180 / Math.PI
            });
        }
        
        // Apply north orientation to cube's Z-axis rotation (yaw)
        // This keeps the cube facing north regardless of device orientation
        this.cube.rotation.z = northRotation;
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        // Physics-based smooth interpolation for head pose
        const positionSmooth = 0.08;
        const rotationSmooth = 0.1;
        
        this.headX += (this.targetHeadX - this.headX) * positionSmooth;
        this.headY += (this.targetHeadY - this.headY) * positionSmooth;
        this.headZ += (this.targetHeadZ - this.headZ) * positionSmooth;
        
        this.headYaw += (this.targetYaw - this.headYaw) * rotationSmooth;
        this.headPitch += (this.targetPitch - this.headPitch) * rotationSmooth;
        this.headRoll += (this.targetRoll - this.headRoll) * rotationSmooth;
        
        // Real-world cube behavior: cube stays fixed, camera moves
        // This creates parallax effect as if you're looking at a real object
        const cameraDistance = 5;
        const parallaxScale = 2.5;
        
        // Camera moves based on head position (parallax effect)
        this.camera.position.x = this.headX * parallaxScale;
        this.camera.position.y = this.headY * parallaxScale;
        this.camera.position.z = cameraDistance + this.headZ * parallaxScale;
        
        // Camera also rotates slightly based on head rotation for natural feel
        this.camera.rotation.y = -this.headYaw * 0.3;
        this.camera.rotation.x = -this.headPitch * 0.3;
        this.camera.rotation.z = -this.headRoll * 0.2;
        
        // Camera always looks at the cube (fixed at origin)
        this.camera.lookAt(0, 0, 0);
        
        // Cube stays fixed in space - no movement or rotation
        // This creates the illusion of a real object existing in 3D space
        this.cube.position.set(0, 0, 0);
        this.cube.rotation.set(0, 0, 0);
        
        // Subtle cube rotation based on viewing angle for enhanced realism
        // The cube slightly rotates to face the viewer, like a real object would
        this.cube.rotation.y = this.headYaw * 0.1;
        this.cube.rotation.x = this.headPitch * 0.1;
        
        // Apply north orientation if enabled
        if (this.isNorthOriented) {
            this.applyNorthOrientation();
        }
        
        this.renderer.render(this.scene, this.camera);
    }
    
    updateStatus(message, type) {
        this.status.textContent = message;
        this.status.className = type;
    }
}

// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new FaceTracking3D();
});
