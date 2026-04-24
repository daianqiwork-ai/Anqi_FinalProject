/*
  Butterfly Gathering
  - Head & hand tracking
  - Retro 8-bit "?" and "!" bubble above the head.
  - Shockwaves
  - 8-bit sound effects for gathering and scattering.
*/

// ML5 Model references
let handPose;
let bodyPose; 
let video;
let hands = [];
let poses = []; 
let butterflies = [];
let particles = [];
let shockwaves = [];

let wasPalmOpen = false;
let exclamationTimer = 0; 
let wasGathering = false; //Prevent repeating gathering sound

const MAX_BUTTERFLIES = 40; //Max butterflies
const MAX_PARTICLES = 100; //Max particles

// Web Audio API
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

//Load hand and body pose
function preload() {
  handPose = ml5.handPose({ maxHands: 1, flipped: true });
  bodyPose = ml5.bodyPose({ flipped: true }); 
}

function setup() {
  createCanvas(640, 480); //Create canvas
  video = createCapture(VIDEO, { flipped: true });
  video.size(640, 480);
  video.hide();
  
  //Detect hand and body poses
  handPose.detectStart(video, gotHands);
  bodyPose.detectStart(video, gotPoses); 

  for (let i = 0; i < MAX_BUTTERFLIES; i++) {
    butterflies.push(new Butterfly());
  }
}

function draw() {
  image(video, 0, 0, width, height);

  // Dark overlay to make glows pop
  fill(0, 0, 0, 40);
  rect(0, 0, width, height);

  let palmOpen = false;
  let handCenter = null;
  let headCenter = null;

  // Find Head Position 
  if (poses.length > 0) {
    let nose = poses[0].nose;
    if (nose && nose.confidence > 0.1) {
      headCenter = createVector(nose.x, nose.y - 120);
    }
  }

  // Find Hand Position & Gesture 
  if (hands.length > 0) {
    const kp = hands[0].keypoints;
    let cx = (kp[0].x + kp[5].x + kp[9].x + kp[13].x + kp[17].x) / 5;
    let cy = (kp[0].y + kp[5].y + kp[9].y + kp[13].y + kp[17].y) / 5;
    handCenter = createVector(cx, cy);

    let tips = [8, 12, 16, 20];
    let mcps = [5, 9, 13, 17];
    let extended = 0;
    for (let i = 0; i < tips.length; i++) {
      if (kp[tips[i]].y < kp[mcps[i]].y) extended++;
    }
    palmOpen = extended >= 3;
    
    // Scatter Sound
    if (palmOpen && !wasPalmOpen && handCenter) {
      shockwaves.push(new Shockwave(handCenter.x, handCenter.y));
      exclamationTimer = 60; // Show "!" for 60 frames
      playRetroSound('scatter'); // lay scatter sound
    }

    // Gather Sound
    if (!palmOpen && handCenter && !wasGathering) {
      playRetroSound('pop'); // Play pop sound when gathering starts
      wasGathering = true;
    } else if (palmOpen) {
      wasGathering = false;
    }
  } else {
    // Reset gather state if hands leave screen
    wasGathering = false; 
  }
  
  wasPalmOpen = palmOpen;

  // Update & Draw Butterflies 
  for (let i = butterflies.length - 1; i >= 0; i--) {
    let b = butterflies[i];
    b.update(palmOpen, handCenter);
    b.draw();
    // Remove buttefly if it flies too far off screen
    if (b.isOffScreen()) {
      butterflies.splice(i, 1);
    }
  }

  // Draw Shockwaves & Particles
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    shockwaves[i].update();
    shockwaves[i].draw();
    if (shockwaves[i].isDead()) shockwaves.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw();
    if (particles[i].isDead()) particles.splice(i, 1);
  }
// Every 20 frames, if butterfly < max butterfly, spawn one
  if (butterflies.length < MAX_BUTTERFLIES && frameCount % 20 === 0) {
    butterflies.push(new Butterfly(true));
  }

  // Draw Speech bubble above head 
  if (headCenter) {
    let currentSymbol = null;
    
    if (exclamationTimer > 0) {
      currentSymbol = "!"; 
      exclamationTimer--;
    } else if (handCenter && !palmOpen) {
      currentSymbol = "?"; 
    }

    if (currentSymbol) {
      drawCuteBubble(headCenter.x, headCenter.y, currentSymbol);
    }
  }
}

// 8-Bit Audio Synthesizer
function playRetroSound(type) {

  if (audioCtx.state === 'suspended') audioCtx.resume();
  
  let osc = audioCtx.createOscillator();
  let gainNode = audioCtx.createGain();
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  let now = audioCtx.currentTime;

  if (type === 'scatter') {
    // Classic retro "pew" dropping in pitch  --> Make  use of Oscillator 
    osc.type = 'square';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
    gainNode.gain.setValueAtTime(0.1, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'pop') {
    // Quick ascending "bloop" for the question mark
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.4);
    gainNode.gain.setValueAtTime(0.1, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

//Bubble above head
function drawCuteBubble(x, y, symbol) {
  push();
  
  // Snap floating animation to integer grids to look like a retro sprite
  let floatY = floor(sin(frameCount * 0.1) * 3) * 2; 
  translate(x - 30, y - 60 + floatY); 

  noStroke();
  
  // Outer Black Border 
  fill(75);
  rect(4, 0, 52, 40); // Top/bottom extended base
  rect(0, 4, 60, 32); // Left/right extended base
  
  // Inner White Fill
  fill(255);
  rect(4, 4, 52, 32);
  
  // Draw Pixelated "Stepped" Tail
  fill(75); // Tail Black Outline
  
  // Draw Retro Font
  drawingContext.shadowBlur = 0; 
  fill('#ca8a04'); 
  textFont('Courier New'); // 8-bit vibe
  textStyle(BOLD);
  textSize(28);
  textAlign(CENTER, CENTER);
  text(symbol, 30, 20);

  pop();
}

// Callbacks
function gotHands(results) {
  hands = results;
}

function gotPoses(results) {
  poses = results; 
}

// Classes
class Particle {
  constructor(x, y, col) {
    this.pos = createVector(x, y);
    this.vel = p5.Vector.random2D().mult(random(0.5, 2));
    this.life = 255;
    this.decay = random(10, 20);
    this.size = random(2, 5);
    this.col = color(col);
  }
  update() {
    this.pos.add(this.vel);
    this.life -= this.decay;
  }
  draw() {
    noStroke();
    let c = color(this.col);
    c.setAlpha(this.life);
    fill(c);
    drawingContext.shadowBlur = 5;
    drawingContext.shadowColor = this.col;
    circle(this.pos.x, this.pos.y, this.size);
    drawingContext.shadowBlur = 0;
  }
  isDead() { return this.life <= 0; }
}

class Shockwave {
  constructor(x, y) {
    this.pos = createVector(x, y);
    this.radius = 10;
    this.alpha = 200;
  }
  update() {
    this.radius += 15; 
    this.alpha -= 10;  
  }
  draw() {
    noFill();
    strokeWeight(3);
    stroke(255, 230, 100, this.alpha);
    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = '#fbbf24';
    circle(this.pos.x, this.pos.y, this.radius);
    drawingContext.shadowBlur = 0;
  }
  isDead() { return this.alpha <= 0; }
}

class Butterfly {
  constructor(fromEdge = false) {
    if (fromEdge) {
      let edge = floor(random(4));
      if (edge === 0)      this.pos = createVector(random(width), -20);
      else if (edge === 1) this.pos = createVector(random(width), height + 20);
      else if (edge === 2) this.pos = createVector(-20, random(height));
      else                 this.pos = createVector(width + 20, random(height));
    } else {
      this.pos = createVector(random(width), random(height));
    }
    
    this.vel = p5.Vector.random2D().mult(random(1, 2));
    this.acc = createVector(0, 0);
    this.history = []; 
    this.maxTrail = 60; 
    this.size = random(14, 22);
    this.flapSpeed = random(0.1, 0.2);
    this.noiseOffset = random(1000);

    this.orbitAngle = random(TWO_PI);
    this.orbitRadius = random(15, 45); 
    this.orbitSpeed = random(0.02, 0.05) * (random() > 0.5 ? 1 : -1);
    
    const palettes = [['#fde047', '#eab308'], ['#fef08a', '#ca8a04'], ['#ffda77', '#ffb703']];
    let p = random(palettes);
    this.colOuter = color(p[0]);
    this.colInner = color(p[1]);
  }

  update(isPalmOpen, handCenter) {
    this.acc.set(0, 0);

    let nAngle = noise(this.noiseOffset, frameCount * 0.01) * TWO_PI * 2;
    let wander = createVector(cos(nAngle), sin(nAngle));
    wander.mult(0.05); 
    this.acc.add(wander);
    this.noiseOffset += 0.01;

    if (handCenter) {
      if (!isPalmOpen) {
        this.orbitAngle += this.orbitSpeed;
        let targetX = handCenter.x + cos(this.orbitAngle) * this.orbitRadius;
        let targetY = handCenter.y + sin(this.orbitAngle) * this.orbitRadius;
        let target = createVector(targetX, targetY);
        
        let force = p5.Vector.sub(target, this.pos);
        force.setMag(0.2); 
        this.acc.add(force);
        this.vel.limit(4);
      } else {
        let force = p5.Vector.sub(this.pos, handCenter);
        force.setMag(0.15); 
        this.acc.add(force);
        this.vel.limit(6);
      }
    } else {
      this.vel.limit(2.0);
    }

    this.vel.add(this.acc);
    this.pos.add(this.vel);

    let speed = this.vel.mag();
    if (speed > 3 && particles.length < MAX_PARTICLES) {
      if (random() < 0.3) particles.push(new Particle(this.pos.x, this.pos.y, '#fef08a'));
    }

    this.history.push(this.pos.copy());
    if (this.history.length > this.maxTrail) this.history.shift();
  }

  isOffScreen() {
    let m = 150;
    return (this.pos.x < -m || this.pos.x > width + m || this.pos.y < -m || this.pos.y > height + m);
  }

  draw() {
    let speed = this.vel.mag();

    noFill();
    for (let i = 0; i < this.history.length - 1; i++) {
      let alpha = map(i, 0, this.history.length, 0, 50);
      let weight = map(i, 0, this.history.length, 0.2, 2.5);
      strokeWeight(weight);
      let c = color(this.colOuter);
      c.setAlpha(alpha);
      stroke(c);
      line(this.history[i].x, this.history[i].y, this.history[i+1].x, this.history[i+1].y);
    }

    push();
    translate(this.pos.x, this.pos.y);
    rotate(this.vel.heading() + HALF_PI);
    let wingSpread = map(sin(frameCount * this.flapSpeed), -1, 1, 0.1, 1.0);
    noStroke();
    
    let dynamicBlur = map(speed, 0, 6, 5, 15);
    drawingContext.shadowBlur = dynamicBlur; 
    drawingContext.shadowColor = '#fbbf24'; 
    
    this.drawWingPair(wingSpread, this.size, speed);
    drawingContext.shadowBlur = 0; 
    pop();
  }

  drawWingPair(spread, s, speed) {
    let fastColor = color(255, 255, 200);
    let currentInner = lerpColor(this.colInner, fastColor, map(speed, 0, 6, 0, 0.8));

    for (let side of [-1, 1]) {
      push();
      scale(side * spread, 1);
      fill(red(this.colOuter), green(this.colOuter), blue(this.colOuter), 180);
      beginShape();
      vertex(0, 0);
      bezierVertex(-s * 0.8, -s * 0.6, -s * 0.9, s * 0.2, 0, s * 0.3);
      endShape(CLOSE);
      fill(red(currentInner), green(currentInner), blue(currentInner), 180);
      beginShape();
      vertex(0, 0);
      bezierVertex(-s * 0.4, -s * 0.3, -s * 0.5, 0.1, 0, s * 0.2);
      endShape(CLOSE);
      pop();
    }
  }
}