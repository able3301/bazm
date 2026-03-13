// =========================
// ENTER VR tugma (sizda ishlagan)
// =========================
window.addEventListener('load', () => {
  const scene = document.querySelector('a-scene');
  const btn = document.querySelector('#enterVR');
  if (!scene || !btn) return;

  btn.addEventListener('click', async () => {
    try { await scene.enterVR(); }
    catch (e) { console.error('enterVR failed:', e); }
  });
});

// =========================
// 1) Hotspot bosilganda info panelni yangilash
// =========================
AFRAME.registerComponent('hotspot-info', {
  schema: { title: {type:'string', default:''}, text: {type:'string', default:''} },
  init: function () {
    const show = () => {
      document.querySelector('#infoTitle')?.setAttribute('value', this.data.title || '—');
      document.querySelector('#infoText')?.setAttribute('value', this.data.text || '');
    };
    this.el.addEventListener('click', show);      // VR trigger ham click beradi
    this.el.addEventListener('mousedown', show);
    this.el.addEventListener('grab-start', show);
  }
});

// =========================
// HOTSPOT NEON/PULSE
// =========================
AFRAME.registerComponent('neon-pulse', {
  schema: { max:{type:'number',default:3.0}, dur:{type:'number',default:850}, scale:{type:'number',default:1.18} },
  init: function () {
    this.el.setAttribute('animation__neon', {
      property: 'material.emissiveIntensity',
      dir: 'alternate',
      dur: this.data.dur,
      loop: true,
      easing: 'easeInOutSine',
      to: this.data.max
    });
    this.el.setAttribute('animation__scale', {
      property: 'scale',
      dir: 'alternate',
      dur: this.data.dur,
      loop: true,
      easing: 'easeInOutSine',
      to: `${this.data.scale} ${this.data.scale} ${this.data.scale}`
    });
  }
});

// =========================
// Panel doim kamera tomonga qarasin
// =========================
AFRAME.registerComponent('billboard', {
  tick: function () {
    const cam = document.querySelector('[camera]');
    if (!cam) return;
    const camPos = new THREE.Vector3();
    cam.object3D.getWorldPosition(camPos);
    this.el.object3D.lookAt(camPos);
  }
});

// =========================
// Desktop arrow move
// =========================
AFRAME.registerComponent('arrow-move', {
  schema: { speed: { type: 'number', default: 2.2 } },
  init: function () {
    this.keys = { up:false, down:false, left:false, right:false };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowUp') this.keys.up = true;
      if (e.code === 'ArrowDown') this.keys.down = true;
      if (e.code === 'ArrowLeft') this.keys.left = true;
      if (e.code === 'ArrowRight') this.keys.right = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowUp') this.keys.up = false;
      if (e.code === 'ArrowDown') this.keys.down = false;
      if (e.code === 'ArrowLeft') this.keys.left = false;
      if (e.code === 'ArrowRight') this.keys.right = false;
    });
  },
  tick: function (t, dt) {
    const dts = (dt || 0) / 1000;
    if (!dts) return;

    let f = 0, s = 0;
    if (this.keys.up) f += 1;
    if (this.keys.down) f -= 1;
    if (this.keys.right) s += 1;
    if (this.keys.left) s -= 1;
    if (f === 0 && s === 0) return;

    const cam = document.querySelector('#cam');
    const camRot = cam ? cam.getAttribute('rotation') : {x:0,y:0,z:0};
    const yaw = THREE.MathUtils.degToRad(camRot.y);

    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

    const v = new THREE.Vector3();
    v.addScaledVector(forward, f);
    v.addScaledVector(right, s);

    if (v.lengthSq() > 1) v.normalize();
    v.multiplyScalar(this.data.speed * dts);

    const pos = this.el.getAttribute('position');
    this.el.setAttribute('position', { x: pos.x + v.x, y: pos.y, z: pos.z + v.z });
  }
});

// =========================
// auto-fit-pivot
// =========================
AFRAME.registerComponent('auto-fit-pivot', {
  schema: { targetSize: { type: 'number', default: 3.2 } },
  init: function () {
    this.el.addEventListener('model-loaded', () => {
      const root = this.el.getObject3D('mesh');
      if (!root) return;

      let pivot = this.el.getObject3D('pivot');
      if (!pivot) {
        pivot = new THREE.Group();
        this.el.setObject3D('pivot', pivot);
        this.el.object3D.remove(root);
        pivot.add(root);
        this.el.object3D.add(pivot);
      }

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      root.position.sub(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const s = this.data.targetSize / maxDim;
      root.scale.setScalar(s);
    });
  }
});

// =========================
// Ctrl+drag rotate (desktop)
// =========================
AFRAME.registerComponent('ctrl-drag-rotate', {
  schema: { target: { type: 'selector' }, speed: { type: 'number', default: 0.25 } },
  init: function () {
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.targetEl = this.data.target || this.el;
    this.cam = document.querySelector('#cam');

    const bindAfterCanvas = () => {
      const c = this.el.sceneEl.canvas;
      if (!c) return;

      c.addEventListener('mousedown', (e) => {
        if (!(e.ctrlKey && e.button === 0)) return;
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (this.cam) this.cam.setAttribute('look-controls', 'enabled', false);
        e.preventDefault();
        e.stopPropagation();
      }, true);

      window.addEventListener('mouseup', () => {
        if (!this.dragging) return;
        this.dragging = false;
        if (this.cam) this.cam.setAttribute('look-controls', 'enabled', true);
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;

        const rot = this.targetEl.getAttribute('rotation');
        this.targetEl.setAttribute('rotation', {
          x: rot.x + dy * this.data.speed,
          y: rot.y + dx * this.data.speed,
          z: rot.z
        });

        e.preventDefault();
        e.stopPropagation();
      }, true);
    };

    if (this.el.sceneEl.hasLoaded) bindAfterCanvas();
    else this.el.sceneEl.addEventListener('renderstart', bindAfterCanvas);
  }
});

// =====================================================
// ✅ 1) Raycaster'ni “cell mesh”ga ham ishlatib qo'yish
//    Shunda lazer hujayraning istalgan joyiga tekkanda ham intersection bo'ladi
// =====================================================
AFRAME.registerComponent('raycaster-include-cell', {
  schema: {
    hands: { type: 'string', default: '#leftHand,#rightHand' },
    selector: { type: 'string', default: '.hotspot, #cell, .grabbable' } // #cell — muhim!
  },
  init: function () {
    this.el.sceneEl.addEventListener('loaded', () => {
      const list = this.data.hands.split(',').map(s => s.trim()).filter(Boolean);
      list.forEach(sel => {
        const hand = document.querySelector(sel);
        if (!hand) return;

        // raycaster bo'lmasa ham keyin qo'shilsa ishlasin
        const apply = () => {
          if (!hand.hasAttribute('raycaster')) return;
          const cur = hand.getAttribute('raycaster') || {};
          hand.setAttribute('raycaster', Object.assign({}, cur, { objects: this.data.selector }));
        };

        apply();
        hand.addEventListener('componentchanged', (e) => {
          if (e.detail?.name === 'raycaster') apply();
        });
      });
    });
  }
});

// =====================================================
// ✅ 2) VR GRAB: Grip bosib turing = ushlaydi
//    MUHIM O'ZGARISH: ray urgan obyekt el'idan parent bo'ylab yuqoriga chiqib
//    `.grabbable`ni topadi (cell model mesh'iga teksa ham cellWrap topiladi)
// =====================================================
AFRAME.registerComponent('xr-grabber', {
  schema: { targets: { type: 'string', default: '.grabbable' } },

  init: function () {
    this.grabbed = null;
    this.origParent = null;

    this.tmpPos = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.tmpScale = new THREE.Vector3();

    this.el.addEventListener('gripdown', () => this.tryGrab());
    this.el.addEventListener('gripup', () => this.release());
  },

  // ray urgan joydan parent bo'ylab selector topish
  _findTargetFromHitEl: function (startEl) {
    let cur = startEl;
    const selector = this.data.targets;
    while (cur && cur !== this.el.sceneEl) {
      if (cur.matches && cur.matches(selector)) return cur;
      cur = cur.parentEl;
    }
    return null;
  },

  tryGrab: function () {
    if (this.grabbed) return;
    const ray = this.el.components.raycaster;
    if (!ray) return;

    const hits = ray.intersections;
    if (!hits || !hits.length) return;

    // eng yaqin urilgan obyekt
    const first = hits[0];
    const hitEl = first?.object?.el;
    if (!hitEl) return;

    const targetEl = this._findTargetFromHitEl(hitEl);
    if (!targetEl) return;

    // world transformni olamiz
    targetEl.object3D.updateMatrixWorld(true);
    targetEl.object3D.matrixWorld.decompose(this.tmpPos, this.tmpQuat, this.tmpScale);

    this.origParent = targetEl.parentEl;
    this.grabbed = targetEl;

    // controllerga attach
    this.el.object3D.add(targetEl.object3D);

    // transformni saqlab qolish
    targetEl.object3D.position.copy(this.tmpPos);
    targetEl.object3D.quaternion.copy(this.tmpQuat);
    targetEl.object3D.scale.copy(this.tmpScale);
    this.el.object3D.worldToLocal(targetEl.object3D.position);

    targetEl.emit('grabbed', { by: this.el }, false);
  },

  release: function () {
    if (!this.grabbed || !this.origParent) return;

    const obj = this.grabbed.object3D;
    obj.updateMatrixWorld(true);
    obj.matrixWorld.decompose(this.tmpPos, this.tmpQuat, this.tmpScale);

    this.origParent.object3D.add(obj);

    obj.position.copy(this.tmpPos);
    obj.quaternion.copy(this.tmpQuat);
    obj.scale.copy(this.tmpScale);
    this.origParent.object3D.worldToLocal(obj.position);

    this.grabbed.emit('released', {}, false);

    this.grabbed = null;
    this.origParent = null;
  }
});

// =========================
// VR SNAP TURN (o‘ng joystick)
// =========================
AFRAME.registerComponent('vr-snap-turn', {
  schema: { enabled: { type:'boolean', default:true }, snapDeg: { type:'number', default:30 } },
  init: function () {
    this.right = null;
    this.cooldown = 0;
    this.el.sceneEl.addEventListener('loaded', () => {
      this.right = document.querySelector('#rightHand');
    });
  },
  tick: function (t, dt) {
    if (!this.data.enabled || !this.right) return;

    const gp = this.right.components['oculus-touch-controls']?.controller?.gamepad
            || this.right.components['oculus-touch-controls']?.controller?.gamepad; // safe
    if (!gp || !gp.axes || gp.axes.length < 4) return;

    const x = gp.axes[2] ?? 0; // right stick x
    this.cooldown = Math.max(0, this.cooldown - (dt || 0));
    if (this.cooldown > 0) return;

    if (x > 0.7) { this.turn(+this.data.snapDeg); this.cooldown = 220; }
    else if (x < -0.7) { this.turn(-this.data.snapDeg); this.cooldown = 220; }
  },
  turn: function (deg) {
    const rot = this.el.getAttribute('rotation') || {x:0,y:0,z:0};
    this.el.setAttribute('rotation', { x: rot.x, y: rot.y + deg, z: rot.z });
  }
});

// =========================
// Controller trigger bilan hotspot "click" qilish
// =========================
AFRAME.registerComponent('controller-clicker', {
  schema: { targets: { type: 'string', default: '.hotspot' } },

  init: function () {
    this.onTriggerDown = this.onTriggerDown.bind(this);
    this.el.addEventListener('triggerdown', this.onTriggerDown);
  },

  remove: function () {
    this.el.removeEventListener('triggerdown', this.onTriggerDown);
  },

  onTriggerDown: function () {
    const ray = this.el.components.raycaster;
    if (!ray || !ray.intersections || ray.intersections.length === 0) return;

    const hitObj = ray.intersections[0].object;
    let hitEl = hitObj?.el;
    if (!hitEl) return;

    const selector = this.data.targets;
    while (hitEl && hitEl !== this.el.sceneEl) {
      if (hitEl.matches && hitEl.matches(selector)) {
        hitEl.emit('click', { by: this.el }, false);
        return;
      }
      hitEl = hitEl.parentEl;
    }
  }
});

// =====================================================
// ✅ 3) ROOM DEVORLARINI “QATTIQ” QILISH (AABB clamp)
//    - room.glb yuklangandan keyin bounding box olinadi
//    - rig pozitsiyasi shu box ichida “qamalib” yuradi
// =====================================================
AFRAME.registerComponent('room-bounds', {
  schema: {
    room: { type: 'selector' },   // #room
    rig: { type: 'selector' },    // #rig
    padding: { type: 'number', default: 0.25 }, // devordan ichkariga masofa
    updateMs: { type: 'number', default: 600 }  // bbox qayta hisoblash intervali
  },

  init: function () {
    this.box = new THREE.Box3();
    this.tmpMin = new THREE.Vector3();
    this.tmpMax = new THREE.Vector3();
    this.tmpPos = new THREE.Vector3();
    this._acc = 0;

    this._ready = false;

    // room model loaded bo'lganda bbox tayyorlaymiz
    const roomEl = this.data.room;
    if (roomEl) {
      roomEl.addEventListener('model-loaded', () => {
        this._recalc();
        this._ready = true;
      });
    }

    // fallback: birozdan keyin ham urinish
    setTimeout(() => { this._recalc(); this._ready = true; }, 1500);
  },

  _recalc: function () {
    const roomEl = this.data.room;
    if (!roomEl) return;

    const obj = roomEl.getObject3D('mesh') || roomEl.object3D;
    if (!obj) return;

    // world bbox
    obj.updateMatrixWorld(true);
    this.box.setFromObject(obj);

    // padding bilan ichkariga siqamiz
    this.tmpMin.copy(this.box.min);
    this.tmpMax.copy(this.box.max);

    const p = this.data.padding;
    this.tmpMin.x += p; this.tmpMin.z += p;
    this.tmpMax.x -= p; this.tmpMax.z -= p;

    // Y bo'yicha cheklamaymiz (balandlik o'zgarmasin!)
  },

  tick: function (t, dt) {
    const rigEl = this.data.rig;
    if (!rigEl) return;

    // bbox vaqti-vaqti bilan yangilansin (room scale/pos o'zgarsa)
    this._acc += (dt || 0);
    if (this._acc > this.data.updateMs) {
      this._acc = 0;
      this._recalc();
    }

    if (!this._ready) return;

    // rig pozitsiyasini clamp qilamiz
    const pos = rigEl.getAttribute('position');
    if (!pos) return;

    let x = pos.x, y = pos.y, z = pos.z;

    if (x < this.tmpMin.x) x = this.tmpMin.x;
    if (x > this.tmpMax.x) x = this.tmpMax.x;

    if (z < this.tmpMin.z) z = this.tmpMin.z;
    if (z > this.tmpMax.z) z = this.tmpMax.z;

    if (x !== pos.x || z !== pos.z) {
      rigEl.setAttribute('position', { x, y, z });
    }
  }
});
