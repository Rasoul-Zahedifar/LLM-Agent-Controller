// frontend/src/components/avatar/avatar.jsx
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

  // Initialize Three.js scene, camera, renderer
  useEffect(() => {
    if (!isVisible || !mountRef.current) return;

    const container = mountRef.current;
    const w = container.clientWidth || 230;
    const h = container.clientHeight || 230;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = null;
    sceneRef.current = scene;

    // Camera — wider FOV to keep hand gestures inside frame
    const camera = new THREE.PerspectiveCamera(52, w / h, 0.1, 1000);
    camera.position.set(-0.02, 1.15, 1.05);
    camera.lookAt(0.15, 1.15, 0.2);
    cameraRef.current = camera;

    // Renderer — sized to container
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Resize renderer when container size changes
    const ro = new ResizeObserver(([entry]) => {
      const { width: rw, height: rh } = entry.contentRect;
      if (rw && rh) {
        renderer.setSize(rw, rh);
        camera.aspect = rw / rh;
        camera.updateProjectionMatrix();
      }
    });
    ro.observe(container);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.2));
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

    // Load GLB model
    const loader = new GLTFLoader();
    loader.load(
      modelPath,
      (gltf) => {
        const model = gltf.scene;
        modelRef.current = model;

        // Center and scale model
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        model.position.set(-center.x, -center.y, -center.z);
        const scale = 1.8 / Math.max(size.x, size.y, size.z);
        model.scale.setScalar(scale);
        model.position.y = -0.3;

        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material) child.material.needsUpdate = true;
          }
        });

        scene.add(model);

        // Animation setup
        if (gltf.animations?.length) {
          const mixer = new THREE.AnimationMixer(model);
          mixerRef.current = mixer;
          gltf.animations.forEach((clip) => {
            actionsRef.current[clip.name] = mixer.clipAction(clip);
          });
          playBodyAnimation(bodyAnimation);
          if (faceAnimation) playFaceAnimation(faceAnimation);
        }

        setIsLoading(false);
      },
      undefined,
      () => setIsLoading(false)
    );

    // Animation loop
    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);
      const delta = clockRef.current.getDelta();
      if (mixerRef.current) mixerRef.current.update(delta);
      renderer.render(scene, camera);
    };
    animate();

    // Cleanup
    return () => {
      ro.disconnect();
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      actionsRef.current = {};
      currentBodyActionRef.current = null;
      currentFaceActionRef.current = null;

      if (modelRef.current) {
        modelRef.current.traverse((child) => {
          if (child?.isMesh) {
            if (child.geometry?.dispose) child.geometry.dispose();
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              if (!m) return;
              Object.values(m).forEach((v) => {
                if (v && typeof v === 'object' && typeof v.dispose === 'function') v.dispose();
              });
              if (m.dispose) m.dispose();
            });
          }
        });
        scene.remove(modelRef.current);
        modelRef.current = null;
      }

      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
    };
  }, [isVisible, modelPath]);

  // Play body animation with crossfade
  const playBodyAnimation = (animName) => {
    if (!mixerRef.current || !actionsRef.current) return;
    if (currentBodyActionRef.current) currentBodyActionRef.current.fadeOut(0.3);
    const action = findAction(animName);
    if (action) {
      action.reset().fadeIn(0.3).play();
      currentBodyActionRef.current = action;
    }
  };

  // Play face animation with crossfade
  const playFaceAnimation = (animName) => {
    if (!mixerRef.current || !actionsRef.current) return;
    if (currentFaceActionRef.current) currentFaceActionRef.current.fadeOut(0.3);
    const action = findAction(animName);
    if (action) {
      action.reset().fadeIn(0.3).play();
      currentFaceActionRef.current = action;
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

  useEffect(() => {
    if (mixerRef.current && actionsRef.current) playBodyAnimation(bodyAnimation);
  }, [bodyAnimation]);

  useEffect(() => {
    if (!mixerRef.current || !actionsRef.current) return;
    if (faceAnimation) {
      playFaceAnimation(faceAnimation);
    } else if (currentFaceActionRef.current) {
      currentFaceActionRef.current.fadeOut(0.3);
      currentFaceActionRef.current = null;
    }
  }, [faceAnimation]);

  if (!isVisible) return null;

  const positionClass = `avatar-position-${position}`;

  return (
    <div className={`avatar-container ${positionClass}`}>
      {isLoading && (
        <div className="avatar-loading">
          <div className="avatar-spinner"></div>
          <div style={{ color: '#667eea', fontSize: '12px', marginTop: '8px', fontWeight: '500' }}>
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
