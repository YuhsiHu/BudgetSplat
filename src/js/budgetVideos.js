(function () {
  'use strict';

  var GROUP_SELECTOR = '[data-budget-video-group]';
  var MAX_DRIFT_SECONDS = 0.12;

  function updateButton(button, isPaused) {
    if (!button) return;

    var label = button.querySelector('[data-budget-playback-label]');
    var icon = button.querySelector('i');
    var groupName = button.closest(GROUP_SELECTOR).getAttribute('aria-labelledby');
    var heading = groupName ? document.getElementById(groupName) : null;
    var description = heading ? heading.textContent.trim().toLowerCase() : 'budget';

    if (label) label.textContent = isPaused ? 'Play' : 'Pause';
    if (icon) {
      icon.classList.toggle('fa-play', isPaused);
      icon.classList.toggle('fa-pause', !isPaused);
    }

    button.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
    button.setAttribute('aria-label', (isPaused ? 'Play ' : 'Pause ') + description + ' videos');
  }

  function initBudgetVideoGroup(group) {
    var videos = Array.from(group.querySelectorAll('video'));
    var button = group.querySelector('[data-budget-playback-toggle]');
    if (!videos.length || !button) return;

    var master = videos[0];
    var followers = videos.slice(1);
    var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var shouldPlay = !prefersReducedMotion;
    var isVisible = false;
    var syncFrame = 0;

    function alignFollowers() {
      var masterTime = master.currentTime;
      var masterDuration = master.duration;

      followers.forEach(function (video) {
        if (!Number.isFinite(video.duration) || video.readyState < 1) return;

        video.playbackRate = master.playbackRate;
        var drift = Math.abs(video.currentTime - masterTime);
        if (Number.isFinite(masterDuration) && masterDuration > 0) {
          drift = Math.min(drift, Math.abs(masterDuration - drift));
        }
        if (drift > MAX_DRIFT_SECONDS) video.currentTime = masterTime;
      });
    }

    function monitorSync() {
      window.cancelAnimationFrame(syncFrame);
      if (!isVisible || master.paused) return;

      alignFollowers();
      syncFrame = window.requestAnimationFrame(monitorSync);
    }

    function pauseGroup() {
      window.cancelAnimationFrame(syncFrame);
      videos.forEach(function (video) { video.pause(); });
      updateButton(button, true);
    }

    function playGroup() {
      if (!isVisible || !shouldPlay) return;

      alignFollowers();
      videos.forEach(function (video) {
        video.play().catch(function () {
          updateButton(button, true);
        });
      });
      updateButton(button, false);
      monitorSync();
    }

    button.addEventListener('click', function () {
      if (shouldPlay && !master.paused) {
        shouldPlay = false;
        pauseGroup();
        return;
      }

      shouldPlay = true;
      playGroup();
    });

    master.addEventListener('playing', function () {
      if (!shouldPlay || !isVisible) return;
      updateButton(button, false);
      monitorSync();
    });

    master.addEventListener('pause', function () {
      if (isVisible) updateButton(button, true);
    });

    master.addEventListener('seeked', alignFollowers);

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        isVisible = entry.isIntersecting;
        if (isVisible && shouldPlay) {
          playGroup();
        } else {
          pauseGroup();
        }
      });
    }, {
      threshold: 0.12,
      rootMargin: '100px 0px',
    });

    observer.observe(group);
    if (prefersReducedMotion) pauseGroup();
  }

  window.addEventListener('DOMContentLoaded', function () {
    var groups = document.querySelectorAll(GROUP_SELECTOR);

    if (window.__SITE_LITE__) {
      groups.forEach(function (group) {
        var button = group.querySelector('[data-budget-playback-toggle]');
        if (!button) return;
        button.disabled = true;
        button.setAttribute('aria-label', 'Videos disabled in lite mode');
        var label = button.querySelector('[data-budget-playback-label]');
        if (label) label.textContent = 'Disabled';
      });
      return;
    }

    groups.forEach(initBudgetVideoGroup);
  });
})();
