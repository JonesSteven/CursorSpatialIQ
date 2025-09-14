// Spatial IQ Game Implementation
class SpatialIQGame {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.primaryObject = null;
        this.comparisonObjects = [];
        this.comparisonScenes = [];
        this.comparisonRenderers = [];
        this.selectedObjects = new Set();
        this.correctAnswers = new Set();
        this.timeRemaining = 120;
        this.rotationCount = 0;
        this.gameActive = false;
        this.timer = null;
        this.currentLevel = 1;
        this.blockSize = 0.5;
        this.currentStructures = null; // Store current challenge for try again
        
        this.init();
    }
    
    init() {
        this.setupThreeJS();
        this.startNewChallenge();
    }
    
    setupThreeJS() {
        // Setup primary object scene
        const primaryContainer = document.getElementById('primaryObjectContainer');
        const containerRect = primaryContainer.getBoundingClientRect();
        
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, containerRect.width / containerRect.height, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        
        this.renderer.setSize(containerRect.width, containerRect.height);
        this.renderer.setClearColor(0xf8fafc, 1);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // Clear loading message and add renderer
        primaryContainer.innerHTML = '';
        primaryContainer.appendChild(this.renderer.domElement);
        
        // Setup lighting
        const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(10, 10, 5);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);
        
        // Position camera closer to make objects larger
        this.camera.position.set(2.5, 2.5, 4);
        this.camera.lookAt(0, 0, 0);
        
        // Setup comparison object renderers
        this.setupComparisonRenderers();
        
        // Handle window resize
        window.addEventListener('resize', () => this.handleResize());
    }
    
    setupComparisonRenderers() {
        const comparisonGrid = document.getElementById('comparisonGrid');
        comparisonGrid.innerHTML = '';
        
        for (let i = 0; i < 6; i++) {
            const objectDiv = document.createElement('div');
            objectDiv.className = 'comparison-object';
            objectDiv.dataset.index = i;
            
            const label = document.createElement('div');
            label.className = 'object-label';
            label.textContent = String.fromCharCode(65 + i); // A, B, C, D, E, F
            objectDiv.appendChild(label);
            
            const container3d = document.createElement('div');
            container3d.className = 'comparison-3d-container';
            container3d.onclick = () => this.toggleSelection(i);
            objectDiv.appendChild(container3d);
            
            const controls = document.createElement('div');
            controls.className = 'comparison-controls';
            controls.innerHTML = `
                <button class="comparison-rotate-btn" onclick="rotateComparison(${i}, 'z', -30)">↶</button>
                <button class="comparison-rotate-btn" onclick="rotateComparison(${i}, 'z', 30)">↷</button>
                <button class="comparison-rotate-btn" onclick="rotateComparison(${i}, 'x', -30)">⤴️</button>
                <button class="comparison-rotate-btn" onclick="rotateComparison(${i}, 'x', 30)">⤵️</button>
                <button class="comparison-rotate-btn" onclick="rotateComparison(${i}, 'y', -30)">↺</button>
                <button class="comparison-rotate-btn" onclick="rotateComparison(${i}, 'y', 30)">↻</button>
            `;
            objectDiv.appendChild(controls);
            
            comparisonGrid.appendChild(objectDiv);
        }
    }
    
    generateBlockStructure() {
        // Generate structures with 4-10 blocks based on level
        const targetSize = Math.min(4 + this.currentLevel, 10);
        const variance = Math.floor(Math.random() * 3) - 1; // -1, 0, or 1
        const finalSize = Math.max(4, Math.min(10, targetSize + variance));
        
        return this.createRandomStructure(finalSize);
    }
    
    createRandomStructure(targetBlocks) {
        const blocks = [[0, 0, 0]]; // Start with origin block
        const usedPositions = new Set(['0,0,0']);
        
        // Keep adding blocks until we reach target size
        while (blocks.length < targetBlocks) {
            // Pick a random existing block to extend from
            const baseBlock = blocks[Math.floor(Math.random() * blocks.length)];
            
            // Try all 6 adjacent positions
            const directions = [
                [1, 0, 0], [-1, 0, 0],  // X axis
                [0, 1, 0], [0, -1, 0],  // Y axis
                [0, 0, 1], [0, 0, -1]   // Z axis
            ];
            
            // Shuffle directions for randomness
            this.shuffleArray(directions);
            
            let blockAdded = false;
            for (const [dx, dy, dz] of directions) {
                const newPos = [
                    baseBlock[0] + dx,
                    baseBlock[1] + dy,
                    baseBlock[2] + dz
                ];
                const posKey = newPos.join(',');
                
                if (!usedPositions.has(posKey)) {
                    blocks.push(newPos);
                    usedPositions.add(posKey);
                    blockAdded = true;
                    break;
                }
            }
            
            // If we couldn't add a block, we might be in a corner
            // Try a more aggressive search from any block
            if (!blockAdded) {
                let found = false;
                for (const baseBlock of blocks) {
                    for (const [dx, dy, dz] of directions) {
                        const newPos = [
                            baseBlock[0] + dx,
                            baseBlock[1] + dy,
                            baseBlock[2] + dz
                        ];
                        const posKey = newPos.join(',');
                        
                        if (!usedPositions.has(posKey)) {
                            blocks.push(newPos);
                            usedPositions.add(posKey);
                            found = true;
                            break;
                        }
                    }
                    if (found) break;
                }
                
                // If still no space, break to avoid infinite loop
                if (!found) break;
            }
        }
        
        return this.normalizeStructure(blocks);
    }
    
    createBlockObject(structure, material, scale = 1) {
        const group = new THREE.Group();
        
        structure.forEach(([x, y, z]) => {
            const geometry = new THREE.BoxGeometry(this.blockSize * scale, this.blockSize * scale, this.blockSize * scale);
            const cube = new THREE.Mesh(geometry, material);
            
            cube.position.set(
                x * this.blockSize * scale,
                y * this.blockSize * scale,
                z * this.blockSize * scale
            );
            
            cube.castShadow = true;
            cube.receiveShadow = true;
            
            // Add edges for better visibility
            const edges = new THREE.EdgesGeometry(geometry);
            const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x000000, linewidth: 2 });
            const wireframe = new THREE.LineSegments(edges, edgeMaterial);
            cube.add(wireframe);
            
            group.add(cube);
        });
        
        // Center the object around its geometric center
        const box = new THREE.Box3().setFromObject(group);
        const center = box.getCenter(new THREE.Vector3());
        
        // Move all children relative to center
        group.children.forEach(child => {
            child.position.sub(center);
        });
        
        // Set group position to origin so rotations happen around world center
        group.position.set(0, 0, 0);
        
        return group;
    }
    
    createRotatedVersions(originalStructure) {
        const rotations = [];
        
        // Define rotation matrices for 90-degree rotations
        const rotateX90 = (point) => [point[0], -point[2], point[1]];
        const rotateY90 = (point) => [point[2], point[1], -point[0]];
        const rotateZ90 = (point) => [-point[1], point[0], point[2]];
        
        // Apply various combinations of rotations
        const rotationFunctions = [
            (struct) => struct.map(rotateX90),
            (struct) => struct.map(rotateY90),
            (struct) => struct.map(rotateZ90),
            (struct) => struct.map(rotateX90).map(rotateY90),
            (struct) => struct.map(rotateX90).map(rotateZ90),
            (struct) => struct.map(rotateY90).map(rotateZ90),
            (struct) => struct.map(rotateX90).map(rotateX90),
            (struct) => struct.map(rotateY90).map(rotateY90),
            (struct) => struct.map(rotateZ90).map(rotateZ90),
            (struct) => struct.map(rotateX90).map(rotateY90).map(rotateZ90),
        ];
        
        rotationFunctions.forEach(rotateFunc => {
            const rotated = rotateFunc(originalStructure);
            const normalized = this.normalizeStructure(rotated);
            
            // Check if this rotation is unique
            if (!this.isStructureEqual(normalized, originalStructure) && 
                !rotations.some(existing => this.isStructureEqual(existing, normalized))) {
                rotations.push(normalized);
            }
        });
        
        return rotations;
    }
    
    normalizeStructure(structure) {
        // Translate structure so minimum coordinates are at origin
        const minX = Math.min(...structure.map(p => p[0]));
        const minY = Math.min(...structure.map(p => p[1]));
        const minZ = Math.min(...structure.map(p => p[2]));
        
        return structure.map(([x, y, z]) => [x - minX, y - minY, z - minZ]);
    }
    
    isStructureEqual(struct1, struct2) {
        if (struct1.length !== struct2.length) return false;
        
        const sorted1 = struct1.map(p => p.join(',')).sort();
        const sorted2 = struct2.map(p => p.join(',')).sort();
        
        return sorted1.every((point, index) => point === sorted2[index]);
    }
    
    generateRandomStructureForComparison() {
        // Create different random structures for variety (4-8 blocks for comparison objects)
        const size = 4 + Math.floor(Math.random() * 5); // 4-8 blocks
        return this.createRandomStructure(size);
    }
    
    startNewChallenge() {
        this.resetGame();
        
        // Generate primary object structure
        const primaryStructure = this.generateBlockStructure();
        
        // Store structures for try again functionality
        this.generateAndStoreChallenge(primaryStructure);
    }
    
    generateAndStoreChallenge(primaryStructure) {
        // Generate rotations and random objects
        const rotatedVersions = this.createRotatedVersions(primaryStructure);
        
        // Determine how many correct answers (2-4)
        const numCorrect = Math.floor(Math.random() * 3) + 2; // 2, 3, or 4
        
        // Select correct rotations
        const selectedRotations = [];
        for (let i = 0; i < numCorrect && i < rotatedVersions.length; i++) {
            selectedRotations.push(rotatedVersions[i]);
        }
        
        // Generate random different objects for remaining slots
        const comparisonStructures = [...selectedRotations];
        for (let i = selectedRotations.length; i < 6; i++) {
            let randomStructure;
            do {
                randomStructure = this.generateRandomStructureForComparison();
            } while (this.isStructureEqual(randomStructure, primaryStructure) ||
                     comparisonStructures.some(existing => this.isStructureEqual(existing, randomStructure)));
            
            comparisonStructures.push(randomStructure);
        }
        
        // Shuffle the comparison objects
        this.shuffleArray(comparisonStructures);
        
        // Store the challenge data for try again
        this.currentStructures = {
            primary: primaryStructure,
            comparisons: comparisonStructures,
            correctRotations: selectedRotations
        };
        
        // Start the challenge
        this.loadChallenge();
    }
    
    loadChallenge() {
        // Create primary object
        const primaryMaterial = new THREE.MeshLambertMaterial({ color: 0x87ceeb }); // Light sky blue
        this.primaryObject = this.createBlockObject(this.currentStructures.primary, primaryMaterial);
        
        // Ensure primary object is exactly centered
        this.primaryObject.position.set(0, 0, 0);
        this.scene.add(this.primaryObject);
        
        // Update correct answers based on shuffled positions
        this.correctAnswers.clear();
        this.currentStructures.comparisons.forEach((structure, index) => {
            if (this.currentStructures.correctRotations.some(rotation => 
                this.isStructureEqual(rotation, structure))) {
                this.correctAnswers.add(index);
            }
        });
        
        // Render comparison objects
        this.renderComparisonObjects(this.currentStructures.comparisons);
        
        // Start timer
        this.startTimer();
        this.gameActive = true;
        
        // Start render loop
        this.animate();
        
        console.log('Correct answers:', Array.from(this.correctAnswers));
    }
    
    shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }
    
    renderComparisonObjects(structures) {
        // Clear previous objects and renderers
        this.comparisonObjects = [];
        this.comparisonScenes = [];
        this.comparisonRenderers = [];
        
        const comparisonDivs = document.querySelectorAll('.comparison-3d-container');
        
        structures.forEach((structure, index) => {
            const container = comparisonDivs[index];
            const existingCanvas = container.querySelector('canvas');
            if (existingCanvas) {
                container.removeChild(existingCanvas);
            }
            
            // Create mini scene for each comparison object
            const scene = new THREE.Scene();
            const containerRect = container.getBoundingClientRect();
            
            // Use square aspect ratio to prevent stretching
            const size = Math.min(containerRect.width - 4, containerRect.height - 4);
            const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000); // 1:1 aspect ratio
            const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            
            renderer.setSize(size, size);
            renderer.setClearColor(0xf8fafc, 1);
            
            // Lighting
            const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
            scene.add(ambientLight);
            
            const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
            directionalLight.position.set(5, 5, 5);
            scene.add(directionalLight);
            
            // Create object with larger scale
            const material = new THREE.MeshLambertMaterial({ color: 0xb0c4de }); // Light steel blue
            const object = this.createBlockObject(structure, material, 1.0);
            scene.add(object);
            
            // Position camera closer to make objects larger
            camera.position.set(1.5, 1.5, 2.5);
            camera.lookAt(0, 0, 0);
            
            // Add some rotation for better view
            object.rotation.x = 0.2;
            object.rotation.y = 0.3;
            
            // Store references for rotation
            this.comparisonObjects.push(object);
            this.comparisonScenes.push({ scene, camera });
            this.comparisonRenderers.push(renderer);
            
            renderer.render(scene, camera);
            
            // Center the canvas in the container
            const canvas = renderer.domElement;
            canvas.style.display = 'block';
            canvas.style.margin = 'auto';
            
            container.appendChild(canvas);
        });
    }
    
    toggleSelection(index) {
        if (!this.gameActive) return;
        
        const objectDiv = document.querySelector(`[data-index="${index}"]`);
        
        if (this.selectedObjects.has(index)) {
            this.selectedObjects.delete(index);
            objectDiv.classList.remove('selected');
        } else {
            this.selectedObjects.add(index);
            objectDiv.classList.add('selected');
        }
        
        this.updateSelectedCount();
    }
    
    rotatePrimary(axis, degrees) {
        if (!this.gameActive || this.timeRemaining <= 0) return;
        
        const radians = (degrees * Math.PI) / 180;
        
        // Store current position to maintain center
        const currentPosition = this.primaryObject.position.clone();
        
        switch(axis) {
            case 'x':
                this.primaryObject.rotation.x += radians;
                break;
            case 'y':
                this.primaryObject.rotation.y += radians;
                break;
            case 'z':
                this.primaryObject.rotation.z += radians;
                break;
        }
        
        // Ensure object stays centered after rotation
        this.primaryObject.position.copy(currentPosition);
        
        // Apply time penalty
        this.timeRemaining = Math.max(0, this.timeRemaining - 3);
        this.rotationCount++;
        this.updateDisplays();
    }
    
    rotateComparison(index, axis, degrees) {
        if (!this.gameActive || index >= this.comparisonObjects.length || this.timeRemaining <= 0) return;
        
        const radians = (degrees * Math.PI) / 180;
        const object = this.comparisonObjects[index];
        const sceneData = this.comparisonScenes[index];
        const renderer = this.comparisonRenderers[index];
        
        // Store current position to maintain center
        const currentPosition = object.position.clone();
        
        switch(axis) {
            case 'x':
                object.rotation.x += radians;
                break;
            case 'y':
                object.rotation.y += radians;
                break;
            case 'z':
                object.rotation.z += radians;
                break;
        }
        
        // Ensure object stays centered after rotation
        object.position.copy(currentPosition);
        
        // Apply time penalty (same as primary object)
        this.timeRemaining = Math.max(0, this.timeRemaining - 3);
        this.rotationCount++;
        this.updateDisplays();
        
        // Re-render the comparison object
        renderer.render(sceneData.scene, sceneData.camera);
    }
    
    startTimer() {
        this.timeRemaining = 120;
        this.updateDisplays();
        
        this.timer = setInterval(() => {
            this.timeRemaining--;
            this.updateDisplays();
            
            if (this.timeRemaining <= 0) {
                this.endGame();
            }
        }, 1000);
    }
    
    updateDisplays() {
        document.getElementById('timerDisplay').textContent = this.timeRemaining;
        document.getElementById('rotationCount').textContent = this.rotationCount;
        document.getElementById('currentLevel').textContent = this.currentLevel;
        
        const timerElement = document.getElementById('timer');
        if (this.timeRemaining <= 10) {
            timerElement.className = 'timer danger';
        } else if (this.timeRemaining <= 30) {
            timerElement.className = 'timer warning';
        } else {
            timerElement.className = 'timer';
        }
    }
    
    updateSelectedCount() {
        document.getElementById('selectedCount').textContent = this.selectedObjects.size;
    }
    
    submitAnswer() {
        if (!this.gameActive) return;
        this.endGame();
    }
    
    endGame() {
        this.gameActive = false;
        clearInterval(this.timer);
        
        // Calculate results
        const correctSelections = Array.from(this.selectedObjects).filter(index => 
            this.correctAnswers.has(index)
        ).length;
        
        const incorrectSelections = this.selectedObjects.size - correctSelections;
        const missedCorrect = this.correctAnswers.size - correctSelections;
        
        const score = Math.max(0, correctSelections - incorrectSelections);
        const maxScore = this.correctAnswers.size;
        const percentage = Math.round((score / maxScore) * 100);
        
        // Show visual feedback on objects with enhanced indicators
        document.querySelectorAll('.comparison-object').forEach((div, index) => {
            const wasSelected = this.selectedObjects.has(index);
            const isCorrect = this.correctAnswers.has(index);
            
            // Remove existing classes
            div.classList.remove('correct', 'incorrect', 'missed', 'correct-selected');
            
            // Add result indicator overlay
            let resultIndicator = div.querySelector('.result-indicator');
            if (!resultIndicator) {
                resultIndicator = document.createElement('div');
                resultIndicator.className = 'result-indicator';
                div.appendChild(resultIndicator);
            }
            
            if (isCorrect && wasSelected) {
                // Correctly selected
                div.classList.add('correct-selected');
                resultIndicator.innerHTML = '<span class="result-icon">✓</span><span class="result-text">CORRECT</span>';
                resultIndicator.className = 'result-indicator correct-indicator';
            } else if (isCorrect && !wasSelected) {
                // Missed correct answer
                div.classList.add('missed');
                resultIndicator.innerHTML = '<span class="result-icon">○</span><span class="result-text">MISSED</span>';
                resultIndicator.className = 'result-indicator missed-indicator';
            } else if (!isCorrect && wasSelected) {
                // Incorrectly selected
                div.classList.add('incorrect');
                resultIndicator.innerHTML = '<span class="result-icon">✗</span><span class="result-text">WRONG</span>';
                resultIndicator.className = 'result-indicator incorrect-indicator';
            } else {
                // Not selected and not correct
                resultIndicator.innerHTML = '';
                resultIndicator.className = 'result-indicator';
            }
        });
        
        // Show feedback with detailed breakdown
        this.showFeedback(percentage, correctSelections, incorrectSelections, missedCorrect);
        
        // Disable submit button and show try again button
        document.getElementById('submitBtn').disabled = true;
        document.getElementById('tryAgainBtn').style.display = 'block';
    }
    
    showFeedback(percentage, correct, incorrect, missed) {
        const feedback = document.getElementById('feedback');
        feedback.style.display = 'block';
        
        let feedbackClass = 'failure';
        let message = 'Try Again!';
        
        if (percentage >= 80) {
            feedbackClass = 'success';
            message = 'Excellent!';
        } else if (percentage >= 60) {
            feedbackClass = 'partial';
            message = 'Good Job!';
        }
        
        // Generate detailed breakdown
        const yourSelections = Array.from(this.selectedObjects).map(i => String.fromCharCode(65 + i)).sort();
        const correctAnswers = Array.from(this.correctAnswers).map(i => String.fromCharCode(65 + i)).sort();
        
        feedback.className = `feedback ${feedbackClass}`;
        feedback.innerHTML = `
            <h3>${message}</h3>
            <p>You scored ${percentage}% on this challenge.</p>
            
            <div class="answer-breakdown">
                <div class="answer-section">
                    <h4><span class="breakdown-icon">👤</span> Your Selections:</h4>
                    <div class="answer-list">
                        ${yourSelections.length > 0 ? yourSelections.join(', ') : 'None selected'}
                    </div>
                </div>
                
                <div class="answer-section">
                    <h4><span class="breakdown-icon">✓</span> Correct Answers:</h4>
                    <div class="answer-list correct-answers">
                        ${correctAnswers.join(', ')}
                    </div>
                </div>
                
                <div class="results-summary">
                    <div class="summary-item correct-summary">
                        <span class="summary-icon">✓</span>
                        <span class="summary-text">${correct} correctly identified</span>
                    </div>
                    ${incorrect > 0 ? `
                    <div class="summary-item incorrect-summary">
                        <span class="summary-icon">✗</span>
                        <span class="summary-text">${incorrect} incorrectly selected</span>
                    </div>
                    ` : ''}
                    ${missed > 0 ? `
                    <div class="summary-item missed-summary">
                        <span class="summary-icon">○</span>
                        <span class="summary-text">${missed} correct answers missed</span>
                    </div>
                    ` : ''}
                </div>
            </div>
            
            <div class="stats">
                <div class="stat-item">
                    <div class="stat-value">${correct}</div>
                    <div class="stat-label">Correct</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${incorrect}</div>
                    <div class="stat-label">Incorrect</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${missed}</div>
                    <div class="stat-label">Missed</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${this.rotationCount}</div>
                    <div class="stat-label">Rotations</div>
                </div>
            </div>
        `;
        
        // Level progression
        if (percentage >= 70) {
            this.currentLevel++;
        }
    }
    
    resetGame() {
        this.selectedObjects.clear();
        this.correctAnswers.clear();
        this.rotationCount = 0;
        this.gameActive = false;
        
        if (this.timer) {
            clearInterval(this.timer);
        }
        
        // Clear primary object
        if (this.primaryObject) {
            this.scene.remove(this.primaryObject);
        }
        
        // Clear comparison objects and renderers
        this.comparisonObjects = [];
        this.comparisonScenes = [];
        this.comparisonRenderers = [];
        
        // Reset UI
        document.querySelectorAll('.comparison-object').forEach(div => {
            div.classList.remove('selected', 'correct-selected', 'incorrect', 'missed');
            
            // Remove result indicators
            const resultIndicator = div.querySelector('.result-indicator');
            if (resultIndicator) {
                resultIndicator.remove();
            }
        });
        
        document.getElementById('feedback').style.display = 'none';
        document.getElementById('submitBtn').disabled = false;
        document.getElementById('tryAgainBtn').style.display = 'none';
        
        this.updateDisplays();
        this.updateSelectedCount();
    }
    
    tryAgain() {
        if (!this.currentStructures) return;
        
        this.resetGame();
        this.loadChallenge();
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (this.primaryObject) {
            this.renderer.render(this.scene, this.camera);
        }
    }
    
    handleResize() {
        const primaryContainer = document.getElementById('primaryObjectContainer');
        const containerRect = primaryContainer.getBoundingClientRect();
        
        this.camera.aspect = containerRect.width / containerRect.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(containerRect.width, containerRect.height);
    }
}

// Global functions for HTML event handlers
let game;

function rotatePrimary(axis, degrees) {
    if (game) {
        game.rotatePrimary(axis, degrees);
    }
}

function rotateComparison(index, axis, degrees) {
    if (game) {
        game.rotateComparison(index, axis, degrees);
    }
}

function submitAnswer() {
    if (game) {
        game.submitAnswer();
    }
}

function startNewChallenge() {
    if (game) {
        game.startNewChallenge();
    }
}

function tryAgain() {
    if (game) {
        game.tryAgain();
    }
}

// Initialize game when page loads
document.addEventListener('DOMContentLoaded', () => {
    game = new SpatialIQGame();
});

// Handle window resize
window.addEventListener('resize', () => {
    if (game) {
        setTimeout(() => game.handleResize(), 100);
    }
});
