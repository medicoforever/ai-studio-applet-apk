(function() {
    'use strict';

    function isHostedAppPage() {
        var h = (window.location.href || '').toLowerCase();
        return h.indexOf('medicoforever.github.io/radiology-dictation') !== -1;
    }

    if (!isHostedAppPage()) return;

    // 1. Hook HTMLAnchorElement.prototype.click to intercept all Blob and Data downloads for native iOS Share Sheet / Files saving
    if (!window.__raddocAnchorHooked) {
        window.__raddocAnchorHooked = true;
        try {
            var origAnchorClick = HTMLAnchorElement.prototype.click;
            HTMLAnchorElement.prototype.click = function() {
                try {
                    var href = this.href || '';
                    var dl = this.getAttribute('download') || this.download;
                    if (href.indexOf('blob:') === 0 || (dl && href.indexOf('data:') === 0)) {
                        var fname = dl || 'medical_report.docx';
                        var xhr = new XMLHttpRequest();
                        xhr.open('GET', href, true);
                        xhr.responseType = 'blob';
                        xhr.onload = function() {
                            var reader = new FileReader();
                            reader.onloadend = function() {
                                if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.iosBridge) {
                                    window.webkit.messageHandlers.iosBridge.postMessage({
                                        action: 'saveBase64File',
                                        base64Data: reader.result,
                                        filename: fname,
                                        mimeType: (xhr.response && xhr.response.type) || 'application/octet-stream'
                                    });
                                }
                            };
                            reader.readAsDataURL(xhr.response);
                        };
                        xhr.send();
                        return;
                    }
                } catch(e) {
                    console.error('[RADDOC] Download interception error:', e);
                }
                return origAnchorClick.apply(this, arguments);
            };
        } catch(e) {}
    }

    if (window.__raddocCleanInjected) {
        if (typeof window.__raddocEnforce === 'function') window.__raddocEnforce();
        return;
    }
    window.__raddocCleanInjected = true;

    // 2. Silent Web Audio Keep-Alive
    window.__raddocEnforce = function() {
        try {
            if (!window.__raddocSilentAudio) {
                try {
                    var audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                    var buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
                    var source = audioCtx.createBufferSource();
                    source.buffer = buffer;
                    source.loop = true;
                    var gainNode = audioCtx.createGain();
                    gainNode.gain.value = 0.0001;
                    source.connect(gainNode);
                    gainNode.connect(audioCtx.destination);
                    source.start(0);
                    window.__raddocSilentAudio = { ctx: audioCtx, src: source };
                } catch(eAudio) {
                    try {
                        var a = document.createElement('audio');
                        a.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
                        a.loop = true;
                        a.volume = 0.01;
                        a.play().catch(function(){});
                        window.__raddocSilentAudio = a;
                    } catch(eAudio2) {}
                }
            }
            if (window.__raddocSilentAudio && window.__raddocSilentAudio.ctx && window.__raddocSilentAudio.ctx.state === 'suspended') {
                window.__raddocSilentAudio.ctx.resume().catch(function(){});
            }
        } catch(e) {}
    };

    window.__raddocEnforce();
    window.addEventListener('touchstart', window.__raddocEnforce, { passive: true });
})();
