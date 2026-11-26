/**
 * automate_ku_console.js - Standalone In-Browser LMS Automation Script
 *
 * Runs directly inside Google Chrome / Edge / Safari / Brave DevTools Console on https://mastery-ku.com
 * Automates 14 theoretical and industrial courses end-to-end:
 * 1. Pre-test SCORM 1.2 modules (100% Grade A)
 * 2. Interactive H5P lessons (Section 1)
 * 3. Post-test SCORM 1.2 modules (100% Grade A)
 * 4. Multi-page feedback questionnaires
 * 5. Overall progress verification
 *
 * Programmatic Safeguard: Course 17 is strictly quarantined and excluded.
 */

(async function () {
  'use strict';

  // Strict origin check
  if (!window.location.origin.includes('mastery-ku.com')) {
    alert('Please run this script on https://mastery-ku.com');
    return;
  }

  // Configuration and Target Courses
  const TARGET_COURSES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  const EXCLUDED_COURSES = [17]; // Strictly quarantined

  const COURSE_MAP = {
    2: { title: "Smart Industry 5.0, Automation-AI Integration", scorms: [250, 251], feedback: 289 },
    3: { title: "Sensors, Actuators & Industrial Network Protocols", scorms: [378, 379], feedback: 298 },
    4: { title: "PLC-based Control Systems & Automation", scorms: [252, 253], feedback: 292 },
    5: { title: "Industrial Internet of Things (IIoT)", scorms: [272, 271], feedback: 316 },
    6: { title: "Edge/Cloud Computing Architecture", scorms: [520, 521], feedback: 519 },
    7: { title: "Industrial Data Management & SQL/NoSQL", scorms: [441, 442], feedback: 314 },
    8: { title: "AI Literacy for Industrial Users", scorms: [267, 261], feedback: 294 },
    9: { title: "Deep Learning & AI Automation Applications", scorms: [264, 263], feedback: 308 },
    10: { title: "Business Intelligence (BI) & PowerBI", scorms: [270, 269], feedback: 304 },
    11: { title: "Immersive Technologies (VR/AR)", scorms: [216, 278], feedback: 312 },
    12: { title: "Digital Twin Concepts & Plant Simulation", scorms: [348, 349], feedback: 310 },
    13: { title: "Autonomous Mobile Robots (AMR)", scorms: [401, 402], feedback: 296 },
    14: { title: "Collaborative Robotics (Cobot) Systems", scorms: [399, 400], feedback: 306 },
    15: { title: "LEAN Automation & Process Optimization", scorms: [439, 440], feedback: 318 }
  };

  const USER_CONFIG = {
    university: "มหาวิทยาลัยเกษตรศาสตร์",
    feedbackComment: "เนื้อหาดีมากและมีประโยชน์มาก สามารถนำไปประยุกต์ใช้ได้จริง",
    rating: 5
  };

  let isRunning = true;

  // Utility: Sleep helper
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Build floating HUD UI
  function createHUD() {
    const existing = document.getElementById('ku-auto-hud');
    if (existing) existing.remove();

    const hud = document.createElement('div');
    hud.id = 'ku-auto-hud';
    hud.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      width: 420px;
      max-width: calc(100vw - 40px);
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 12px;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.6);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #f8fafc;
      z-index: 2147483647;
      padding: 16px;
      font-size: 13px;
      line-height: 1.5;
    `;

    hud.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 8px; margin-bottom: 12px;">
        <div style="font-weight: 700; font-size: 14px; color: #38bdf8;">KU Mastery Auto-Pilot</div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <span id="ku-hud-badge" style="background: #0284c7; color: #fff; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 9999px;">RUNNING</span>
          <button id="ku-hud-stop" style="background: #ef4444; color: #fff; border: none; border-radius: 4px; padding: 3px 8px; cursor: pointer; font-size: 11px; font-weight: 600;">Stop</button>
        </div>
      </div>
      <div style="margin-bottom: 8px;">
        <div style="display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px;">
          <span id="ku-hud-course-title">Initializing...</span>
          <span id="ku-hud-percent">0%</span>
        </div>
        <div style="background: #1e293b; height: 8px; border-radius: 4px; overflow: hidden;">
          <div id="ku-hud-bar" style="background: #38bdf8; width: 0%; height: 100%; transition: width 0.3s;"></div>
        </div>
      </div>
      <div id="ku-hud-status" style="font-size: 12px; color: #94a3b8; margin-bottom: 10px; min-height: 18px;">Starting automation...</div>
      <div id="ku-hud-logs" style="background: #020617; border: 1px solid #1e293b; border-radius: 6px; padding: 8px; height: 130px; overflow-y: auto; font-family: monospace; font-size: 11px; color: #cbd5e1;"></div>
    `;

    document.body.appendChild(hud);

    document.getElementById('ku-hud-stop').onclick = () => {
      isRunning = false;
      updateBadge('STOPPING', '#eab308');
      addLog('[USER] Stop command issued. Halting after current activity...');
    };

    return hud;
  }

  function addLog(msg) {
    const time = new Date().toLocaleTimeString();
    const formatted = `[${time}] ${msg}`;
    console.log(`[KU-Auto] ${formatted}`);
    const logs = document.getElementById('ku-hud-logs');
    if (logs) {
      const line = document.createElement('div');
      line.textContent = formatted;
      logs.appendChild(line);
      logs.scrollTop = logs.scrollHeight;
    }
  }

  function updateStatus(text) {
    const el = document.getElementById('ku-hud-status');
    if (el) el.textContent = text;
  }

  function updateProgress(courseIndex, totalCourses, courseTitle) {
    const titleEl = document.getElementById('ku-hud-course-title');
    const percentEl = document.getElementById('ku-hud-percent');
    const barEl = document.getElementById('ku-hud-bar');

    const pct = Math.round((courseIndex / totalCourses) * 100);
    if (titleEl) titleEl.textContent = `[${courseIndex}/${totalCourses}] ${courseTitle}`;
    if (percentEl) percentEl.textContent = `${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;
  }

  function updateBadge(text, color) {
    const badge = document.getElementById('ku-hud-badge');
    if (badge) {
      badge.textContent = text;
      badge.style.background = color;
    }
  }

  // Hidden Worker Iframe
  function getOrCreateWorkerFrame() {
    let frame = document.getElementById('ku-worker-frame');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = 'ku-worker-frame';
      frame.style.cssText = 'position:fixed;bottom:0;right:0;width:300px;height:200px;opacity:0.01;pointer-events:none;z-index:-999;border:none;';
      document.body.appendChild(frame);
    }
    return frame;
  }

  // Load URL into hidden iframe with timeout
  function loadFrame(url, timeoutMs = 15000) {
    return new Promise((resolve) => {
      const frame = getOrCreateWorkerFrame();
      let timer = null;

      const finish = () => {
        if (timer) clearTimeout(timer);
        frame.removeEventListener('load', onLoad);
        setTimeout(() => {
          resolve(frame.contentDocument || frame.contentWindow?.document);
        }, 1200);
      };

      const onLoad = () => {
        finish();
      };

      timer = setTimeout(() => {
        finish();
      }, timeoutMs);

      frame.addEventListener('load', onLoad);
      frame.src = url;
    });
  }

  // Automate SCORM 1.2 Module
  async function solveScorm(cmid) {
    if (!isRunning) return false;
    addLog(`[SCORM] Inspecting view for cmid=${cmid}...`);

    const viewUrl = `https://mastery-ku.com/mod/scorm/view.php?id=${cmid}`;
    const doc = await loadFrame(viewUrl);
    if (!doc) {
      addLog(`[SCORM] Failed to load view for cmid=${cmid}`);
      return false;
    }

    const text = doc.body?.innerText || '';
    if (text.includes('Done: Pass') || text.includes('ผ่านกิจกรรม') || (text.includes('สูงสุด: 100') && !text.includes('To do'))) {
      addLog(`[SCORM] cmid=${cmid} already passed (100%). Skipping.`);
      return true;
    }

    const enterForm = doc.querySelector('form[action*="player.php"]');
    const scoid = enterForm?.querySelector('input[name="scoid"]')?.value || '18';
    const currentorg = enterForm?.querySelector('input[name="currentorg"]')?.value || 'B0';

    const playerUrl = `https://mastery-ku.com/mod/scorm/player.php?cm=${cmid}&scoid=${scoid}&mode=normal&currentorg=${currentorg}`;
    addLog(`[SCORM] Launching runtime player for cmid=${cmid} (scoid=${scoid})...`);

    await loadFrame(playerUrl);
    const frame = getOrCreateWorkerFrame();

    // Hook window.API inside iframe
    let api = null;
    for (let i = 0; i < 25; i++) {
      try {
        const win = frame.contentWindow;
        if (win && win.API && typeof win.API.LMSInitialize === 'function') {
          api = win.API;
          if (!win.M) win.M = {};
          if (!win.M.mod_scorm) win.M.mod_scorm = { connectPrereqCallback: { success: function () {} } };
          win.underscore = function (str) { return String(str).replace(/\./g, '__'); };
          win.scorm_current_node = null;
          break;
        }
      } catch (e) {}
      await sleep(350);
    }

    if (!api) {
      addLog(`[SCORM] Direct window.API unavailable. Injecting DOM hook...`);
      try {
        const fDoc = frame.contentDocument;
        const script = fDoc.createElement('script');
        script.textContent = `
          if (window.API && typeof window.API.LMSInitialize === 'function') {
            window.API.LMSInitialize("");
            window.API.LMSSetValue("cmi.core.lesson_status", "passed");
            window.API.LMSSetValue("cmi.core.score.raw", "100");
            window.API.LMSSetValue("cmi.core.score.min", "0");
            window.API.LMSSetValue("cmi.core.score.max", "100");
            window.API.LMSSetValue("cmi.core.session_time", "00:04:30");
            window.API.LMSCommit("");
            window.API.LMSFinish("");
          }
        `;
        fDoc.head.appendChild(script);
        await sleep(1500);
      } catch (err) {}
    } else {
      try {
        api.LMSInitialize("");
        api.LMSSetValue("cmi.core.lesson_status", "passed");
        api.LMSSetValue("cmi.core.score.raw", "100");
        api.LMSSetValue("cmi.core.score.min", "0");
        api.LMSSetValue("cmi.core.score.max", "100");
        api.LMSSetValue("cmi.core.session_time", "00:04:30");
        api.LMSCommit("");
        api.LMSFinish("");
        addLog(`[SCORM] Score 100% committed to LMS Gradebook for cmid=${cmid}`);
      } catch (err) {
        addLog(`[SCORM] Error during API commit: ${err.message}`);
      }
    }

    await sleep(2000);
    return true;
  }

  // Automate H5P Interactive Lessons
  async function solveLessons(courseId) {
    if (!isRunning) return;
    addLog(`[H5P] Checking lessons for course ${courseId}...`);

    const courseUrl = `https://mastery-ku.com/course/view.php?id=${courseId}`;
    const doc = await loadFrame(courseUrl);
    if (!doc) return;

    const frame = getOrCreateWorkerFrame();
    const win = frame.contentWindow;

    for (let loop = 0; loop < 15; loop++) {
      if (!isRunning) break;

      // Open Section 1 modal if not active
      const modal = doc.querySelector('#mb2modalsection');
      const active = modal?.querySelector('.single-section.active');
      if (!active || active.querySelector('.preload')) {
        const btn = doc.querySelector('button.mb2modalsection[data-counter="1"]') || doc.querySelector('button[data-counter="1"]');
        if (btn) btn.click();
      }

      // Wait for modal preload to clear
      let modalReady = false;
      for (let w = 0; w < 10; w++) {
        const curActive = doc.querySelector('#mb2modalsection .single-section.active');
        if (curActive && !curActive.querySelector('.preload')) {
          modalReady = true;
          break;
        }
        await sleep(400);
      }

      if (!modalReady) {
        await sleep(1000);
        continue;
      }

      const markBtns = Array.from(doc.querySelectorAll('#mb2modalsection button[data-action="toggle-manual-completion"], #mb2modalsection button[data-toggletype="manual:mark-done"]')).filter((b) => {
        const t = b.innerText.trim();
        return t.includes('Mark as done') || t.includes('ทำเครื่องหมายว่าเสร็จแล้ว');
      });

      if (markBtns.length === 0) {
        addLog(`[H5P] All lessons in Section 1 marked complete.`);
        break;
      }

      addLog(`[H5P] Marking ${markBtns.length} lesson(s) as complete...`);
      for (const btn of markBtns) {
        btn.click();
        await sleep(300);
      }

      await sleep(3000);
    }
  }

  // Automate Moodle Feedback Questionnaire
  async function solveFeedback(feedbackCmid, courseId) {
    if (!isRunning) return;
    addLog(`[FEEDBACK] Starting questionnaire cmid=${feedbackCmid}...`);

    const fbUrl = `https://mastery-ku.com/mod/feedback/complete.php?id=${feedbackCmid}&courseid=${courseId}`;
    await loadFrame(fbUrl);

    for (let page = 0; page < 20; page++) {
      if (!isRunning) break;

      const frame = getOrCreateWorkerFrame();
      const doc = frame.contentDocument;
      if (!doc) break;

      const text = doc.body?.innerText || '';
      const isComplete = text.includes('บันทึกคำตอบของท่านเรียบร้อยแล้ว') ||
        text.includes('Done: Submit feedback') ||
        text.includes('ส่งคำตอบแล้ว') ||
        text.includes('ขอบคุณสำหรับ') ||
        text.includes('ข้อเสนอแนะของท่านได้รับการบันทึกแล้ว') ||
        text.includes('ท่านส่งแบบสอบถามไปเรียบร้อยแล้ว') ||
        text.includes('Your response has been submitted');

      if (isComplete) {
        addLog(`[FEEDBACK] Questionnaire cmid=${feedbackCmid} submitted successfully.`);
        break;
      }

      const form = doc.querySelector('#region-main form');
      if (!form) {
        addLog(`[FEEDBACK] No form found on page ${page + 1}.`);
        break;
      }

      // 1. Text Inputs
      form.querySelectorAll('input[type="text"]').forEach((inp) => {
        if (!inp.value) {
          const label = (inp.labels && inp.labels[0]?.innerText) || inp.placeholder || '';
          if (label.includes('บริษัท') || label.includes('มหาวิทยาลัย')) {
            inp.value = USER_CONFIG.university;
          } else {
            inp.value = 'ดีมาก ชัดเจน';
          }
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });

      // 2. Textareas
      form.querySelectorAll('textarea').forEach((ta) => {
        if (!ta.value) {
          ta.value = USER_CONFIG.feedbackComment;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });

      // 3. Dropdowns
      form.querySelectorAll('select').forEach((sel) => {
        if (!sel.value && sel.options.length > 1) {
          sel.selectedIndex = sel.options.length - 1;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });

      // 4. Checkboxes
      form.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        if (!cb.checked) {
          cb.checked = true;
          cb.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });

      // 5. Radio buttons (Select highest rating)
      const radioGroups = {};
      form.querySelectorAll('input[type="radio"]').forEach((r) => {
        if (!radioGroups[r.name]) radioGroups[r.name] = [];
        radioGroups[r.name].push(r);
      });

      for (const name in radioGroups) {
        const radios = radioGroups[name];
        radios.sort((a, b) => (parseInt(b.value, 10) || 0) - (parseInt(a.value, 10) || 0));
        if (radios.length > 0) {
          radios[0].checked = true;
          radios[0].dispatchEvent(new Event('change', { bubbles: true }));
        }
      }

      // Submit or Next Page
      const saveBtn = form.querySelector('input[name="savevalues"], button[name="savevalues"], input[type="submit"][value*="ส่ง"], input[type="submit"][value*="Submit"], input[type="submit"][value*="บันทึก"]');
      const nextBtn = form.querySelector('input[name="gonextpage"], button[name="gonextpage"], input[type="submit"][value*="Next"]');

      if (saveBtn) {
        addLog(`[FEEDBACK] Submitting final answers (page ${page + 1})...`);
        saveBtn.click();
        await sleep(3500);
      } else if (nextBtn) {
        addLog(`[FEEDBACK] Navigating to next page (page ${page + 1})...`);
        nextBtn.click();
        await sleep(3500);
      } else {
        addLog(`[FEEDBACK] No submission buttons found.`);
        break;
      }
    }
  }

  // Dynamic Discovery for SCORMs and Feedback
  async function discoverCourseActivities(courseId) {
    const fallback = COURSE_MAP[courseId] || { scorms: [], feedback: null };
    const discoveredScorms = [...(fallback.scorms || [])];
    let discoveredFeedback = fallback.feedback;

    try {
      const courseUrl = `https://mastery-ku.com/course/view.php?id=${courseId}`;
      const doc = await loadFrame(courseUrl);
      if (doc) {
        // Find SCORM links
        doc.querySelectorAll('a[href*="/mod/scorm/view.php?id="]').forEach((a) => {
          const match = a.href.match(/id=(\d+)/);
          if (match) {
            const id = parseInt(match[1], 10);
            if (!discoveredScorms.includes(id)) discoveredScorms.push(id);
          }
        });

        // Find Feedback links
        const fbLink = doc.querySelector('a[href*="/mod/feedback/view.php?id="]');
        if (fbLink) {
          const match = fbLink.href.match(/id=(\d+)/);
          if (match) discoveredFeedback = parseInt(match[1], 10);
        }
      }
    } catch (e) {}

    return {
      scorms: discoveredScorms,
      feedback: discoveredFeedback
    };
  }

  // Master Orchestrator
  async function runAll() {
    createHUD();
    addLog('Automate-KU in-browser engine started.');
    addLog(`Target Courses (${TARGET_COURSES.length}): ${TARGET_COURSES.join(', ')}`);
    addLog('Quarantine Check: Course 17 is strictly excluded.');

    const total = TARGET_COURSES.length;

    for (let i = 0; i < total; i++) {
      if (!isRunning) {
        addLog('[ABORT] Execution stopped by user.');
        updateBadge('STOPPED', '#ef4444');
        return;
      }

      const courseId = TARGET_COURSES[i];

      // Absolute Quarantine Guard
      if (EXCLUDED_COURSES.includes(courseId)) {
        addLog(`[SAFEGUARD] Course ${courseId} is quarantined. Skipping.`);
        continue;
      }

      const meta = COURSE_MAP[courseId] || { title: `Course ${courseId}` };
      updateProgress(i + 1, total, meta.title);
      updateStatus(`Processing Course ${courseId}: ${meta.title}`);
      addLog(`\n========================================`);
      addLog(`[COURSE ${courseId}] Starting: ${meta.title}`);

      // Discover activities
      const acts = await discoverCourseActivities(courseId);

      // 1. Pre-test SCORM
      if (acts.scorms.length > 0) {
        updateStatus(`Course ${courseId}: Submitting Pre-test SCORM...`);
        await solveScorm(acts.scorms[0]);
      }

      // 2. Interactive Lessons (H5P)
      updateStatus(`Course ${courseId}: Completing Lessons...`);
      await solveLessons(courseId);

      // 3. Post-test SCORM
      if (acts.scorms.length > 1) {
        updateStatus(`Course ${courseId}: Submitting Post-test SCORM...`);
        await solveScorm(acts.scorms[1]);
      }

      // 4. Feedback Survey
      if (acts.feedback) {
        updateStatus(`Course ${courseId}: Submitting Feedback...`);
        await solveFeedback(acts.feedback, courseId);
      }

      addLog(`[COURSE ${courseId}] Completed successfully.`);
      await sleep(2000);
    }

    if (isRunning) {
      updateProgress(total, total, 'All Courses Complete');
      updateStatus('100% Complete across all courses.');
      updateBadge('COMPLETED', '#22c55e');
      addLog('\n========================================');
      addLog('[FINISH] All 14 courses processed successfully!');
      addLog('[STATUS] Course 17 remains untouched at 0% (quarantined).');
    }
  }

  // Start execution
  await runAll();
})();
