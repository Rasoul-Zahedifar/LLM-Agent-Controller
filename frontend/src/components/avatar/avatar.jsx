// frontend/src/components/avatar/avatar.jsx
// lines with a // at the end are components that can be changed based on style

// imports
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import './avatar.css';

export default function Avatar({
  isVisible = true,
  position = 'bottom-left', //
  bodyAnimation = 'Idle', //
  faceAnimation = null, //
  modelPath = '/models/male_avatar_num1.glb' //
}) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const mixerRef = useRef(null);
  const actionsRef = useRef({});
  const currentBodyActionRef = useRef(null); 
  const currentFaceActionRef = useRef(null);
  const clockRef = useRef(new THREE.Clock());
  const [isLoading, setIsLoading] = useState(true);
  const animationFrameRef = useRef(null);
  const modelRef = useRef(null);

  // reporting avatar presence
  useEffect(() => {
    console.log('🎬 Avatar mounted:', { isVisible, position, bodyAnimation, faceAnimation });
    
    if (!isVisible || !mountRef.current) {
      console.warn('⚠️ Not visible or no mount ref');
      return;
    }

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(null); //
    sceneRef.current = scene;
    console.log('✅ Scene created');

    // Camera setup - FIXED for better framing
    const aspect = 200 / 200; //
    const camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000); //
    
    // Position camera to capture upper body (portrait view)
    camera.position.set(0.05, 1.2, 0.9); //
    camera.lookAt(0.05, 1.2, 0); //
    cameraRef.current = camera;
    console.log('✅ Camera positioned:', camera.position);

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true
    });
    renderer.setSize(200, 200); //
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limit for performance
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    if (mountRef.current) {
      mountRef.current.innerHTML = ''; // Clear any existing content
      mountRef.current.appendChild(renderer.domElement);
      console.log('✅ Renderer attached');
    }
    rendererRef.current = renderer;

    // Enhanced Lighting for better visibility
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(2, 3, 3);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.8);
    fillLight.position.set(-2, 1, -1);
    scene.add(fillLight);

    const backLight = new THREE.DirectionalLight(0xffffff, 0.5);
    backLight.position.set(0, 2, -2);
    scene.add(backLight);
    console.log('✅ Lights added');

    // Load avatar GLB model
    const loader = new GLTFLoader();
    console.log('📦 Loading model from:', modelPath);
    
    loader.load(
      modelPath,
      (gltf) => {
        console.log('✅ Model loaded!');
        console.log('📊 Animations found:', gltf.animations.map(a => a.name));
        
        const model = gltf.scene;
        modelRef.current = model;

        // Calculate bounding box to properly center and scale the model
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        
        console.log('📏 Model dimensions:', {
          size: { x: size.x.toFixed(2), y: size.y.toFixed(2), z: size.z.toFixed(2) },
          center: { x: center.x.toFixed(2), y: center.y.toFixed(2), z: center.z.toFixed(2) }
        });

        // Center the model at origin
        model.position.x = -center.x;
        model.position.y = -center.y;
        model.position.z = -center.z;

        // Scale model to fit nicely in viewport
        const maxDim = Math.max(size.x, size.y, size.z);
        const targetSize = 1.8; //
        const scale = targetSize / maxDim;
        model.scale.setScalar(scale);
        console.log('🔧 Applied scale:', scale.toFixed(3));

        // Adjust final position for portrait view (show upper body)
        model.position.y = -0.3; //

        // Enable shadows
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            
            // Ensure materials are visible
            if (child.material) {
              child.material.needsUpdate = true;
            }
          }
        });

        // reporting if avatar initialization is ready
        scene.add(model);
        console.log('✅ Model added to scene');

        // Animation Setup
        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(model);
          mixerRef.current = mixer;

          gltf.animations.forEach((clip) => {
            const action = mixer.clipAction(clip);
            actionsRef.current[clip.name] = action;
            console.log('🎬 Animation available:', clip.name);
          });

          // Play initial animations
          playBodyAnimation(bodyAnimation);
          if (faceAnimation) {
            playFaceAnimation(faceAnimation);
          }
        } else {
          console.warn('⚠️ No animations found in model');
        }

        setIsLoading(false);
      },
      (progress) => {
        // show loading progress
        const percent = (progress.loaded / progress.total * 100).toFixed(0);
        console.log(`📥 Loading: ${percent}%`);
      },
      (error) => {
        // when no model can be loaded
        console.error('❌ Error loading model:', error);
        setIsLoading(false);
      }
    );

    // Animation loop, updating every step
    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);

      const delta = clockRef.current.getDelta();
      if (mixerRef.current) {
        mixerRef.current.update(delta);
      }

      renderer.render(scene, camera);
    };
    animate();
    console.log('🎬 Animation loop started');

    // Cleanup
    return () => {
      console.log('🧹 Cleaning up');
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (mountRef.current && renderer.domElement && mountRef.current.contains(renderer.domElement)) {
        mountRef.current.removeChild(renderer.domElement);
      }
      
      // Dispose of Three.js resources, removing model
      renderer.dispose();
      if (modelRef.current) {
        scene.remove(modelRef.current);
      }
    };
  }, [isVisible, modelPath]);

  // 🎯 Function: Play Body Animation (Armature)
  const playBodyAnimation = (animName) => {
    if (!mixerRef.current || !actionsRef.current) return;

    console.log('🏃 Playing body animation:', animName);

    // Stop previous body animation
    if (currentBodyActionRef.current) {
      currentBodyActionRef.current.fadeOut(0.3);
    }

    // Find and play new body animation
    const action = findAction(animName);
    if (action) {
      action.reset().fadeIn(0.3).play();
      currentBodyActionRef.current = action;
      console.log('✅ Body animation started:', animName);
    } else {
      console.warn(`⚠️ Body animation "${animName}" not found`);
    }
  };

  // Function: Play Face Animation
  const playFaceAnimation = (animName) => {
    if (!mixerRef.current || !actionsRef.current) return;

    console.log('😊 Playing face animation:', animName);

    // Stop previous face animation
    if (currentFaceActionRef.current) {
      currentFaceActionRef.current.fadeOut(0.3);
    }

    // Find and play new face animation
    const action = findAction(animName);
    if (action) {
      action.reset().fadeIn(0.3).play();
      currentFaceActionRef.current = action;
      console.log('✅ Face animation started:', animName);
    } else {
      console.warn(`⚠️ Face animation "${animName}" not found`);
    }
  };

  // Helper: Find action by name (fuzzy match)
  const findAction = (name) => {
    if (!name) return null;

    // Exact match
    if (actionsRef.current[name]) {
      return actionsRef.current[name];
    }

    // Partial match (case-insensitive)
    const lowerName = name.toLowerCase();
    const matchedKey = Object.keys(actionsRef.current).find(key =>
      key.toLowerCase().includes(lowerName) || lowerName.includes(key.toLowerCase())
    );

    return matchedKey ? actionsRef.current[matchedKey] : null;
  };

  // Handle Body Animation Changes
  useEffect(() => {
    if (mixerRef.current && actionsRef.current) {
      playBodyAnimation(bodyAnimation);
    }
  }, [bodyAnimation]);

  // Handle Face Animation Changes
  useEffect(() => {
    if (mixerRef.current && actionsRef.current) {
      if (faceAnimation) {
        playFaceAnimation(faceAnimation);
      } else if (currentFaceActionRef.current) {
        // Stop face animation if null
        currentFaceActionRef.current.fadeOut(0.3);
        currentFaceActionRef.current = null;
        console.log('⏹️ Face animation stopped');
      }
    }
  }, [faceAnimation]);

  if (!isVisible) return null;

  const positionClass = `avatar-position-${position}`;

  // avatar full output
  return (
    <div className={`avatar-container ${positionClass}`}>
      {isLoading && (
        <div className="avatar-loading">
          <div className="avatar-spinner"></div>
          <div style={{ 
            color: '#667eea', 
            fontSize: '12px', 
            marginTop: '8px',
            fontWeight: '500'
          }}>
            Loading Avatar...
          </div>
        </div>
      )}
      <div
        ref={mountRef}
        className="avatar-canvas"
        style={{ 
          opacity: isLoading ? 0.3 : 1,
          transition: 'opacity 0.5s ease'
        }}
      />
    </div>
  );
}
