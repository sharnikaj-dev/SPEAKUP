/**
 * SPEAKUP - Main Interactive Client Script
 * Handles UI/UX enhancements: theme toggling, View Transitions, scroll-reveal,
 * multi-step wizard, 3D card tilt, mock chat animation, and form micro-interactions.
 * Pure Vanilla JavaScript - Zero Frameworks.
 */

document.addEventListener('DOMContentLoaded', () => {

    // -------------------------------------------------------------------------
    // 1. Theme Toggle (Dark / Light Mode)
    // -------------------------------------------------------------------------
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const mobileThemeToggleBtn = document.getElementById('mobileThemeToggleBtn');

    function toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        try {
            localStorage.setItem('speakup_theme', newTheme);
        } catch (e) {
            console.warn('Unable to persist theme to localStorage', e);
        }
    }

    if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);
    if (mobileThemeToggleBtn) mobileThemeToggleBtn.addEventListener('click', toggleTheme);

    // -------------------------------------------------------------------------
    // 2. View Transitions & Navigation Progress Bar
    // -------------------------------------------------------------------------
    const progressBar = document.getElementById('pageProgressBar');

    function animateProgressBar() {
        if (!progressBar) return;
        progressBar.style.width = '0%';
        progressBar.classList.add('active');
        let width = 0;
        const interval = setInterval(() => {
            if (width >= 85) {
                clearInterval(interval);
            } else {
                width += Math.random() * 25;
                progressBar.style.width = `${Math.min(width, 90)}%`;
            }
        }, 80);
    }

    // Intercept same-origin link clicks for smooth transitions
    document.querySelectorAll('a[href]').forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            const target = link.getAttribute('target');

            // Skip anchor links, javascript:, or external targets
            if (!href || href.startsWith('#') || href.startsWith('javascript:') || target === '_blank') {
                return;
            }

            // Verify same-origin
            try {
                const url = new URL(href, window.location.origin);
                if (url.origin !== window.location.origin) return;

                // Animate progress bar
                animateProgressBar();

                if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    e.preventDefault();
                    document.startViewTransition(() => {
                        window.location.href = href;
                    });
                }
            } catch (err) {
                // Ignore parse errors, allow standard navigation
            }
        });
    });

    // -------------------------------------------------------------------------
    // 3. Navbar Scroll Shrink & Mobile Drawer
    // -------------------------------------------------------------------------
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 20) {
                navbar.classList.add('scrolled');
            } else {
                navbar.classList.remove('scrolled');
            }
        }, { passive: true });
    }

    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const mobileDrawer = document.getElementById('mobileDrawer');
    const closeDrawerBtn = document.getElementById('closeDrawerBtn');

    function openMobileDrawer() {
        if (mobileDrawer) {
            mobileDrawer.classList.add('open');
            mobileDrawer.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeMobileDrawer() {
        if (mobileDrawer) {
            mobileDrawer.classList.remove('open');
            mobileDrawer.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
        }
    }

    if (hamburgerBtn) hamburgerBtn.addEventListener('click', openMobileDrawer);
    if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeMobileDrawer);
    if (mobileDrawer) {
        mobileDrawer.addEventListener('click', (e) => {
            if (e.target === mobileDrawer) closeMobileDrawer();
        });
    }

    // -------------------------------------------------------------------------
    // 4. Scroll Reveal Animations (IntersectionObserver)
    // -------------------------------------------------------------------------
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const revealElements = document.querySelectorAll(
            '.feature-card-overhaul, .step-card, .journey-node-row, .scenario-card-overhaul, .dashboard-hero-card, .reveal-on-scroll'
        );

        if ('IntersectionObserver' in window) {
            const revealObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach((entry, idx) => {
                    if (entry.isIntersecting) {
                        setTimeout(() => {
                            entry.target.classList.add('revealed');
                        }, (idx % 4) * 80);
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

            revealElements.forEach(el => {
                el.classList.add('reveal-init');
                revealObserver.observe(el);
            });
        }
    }

    // -------------------------------------------------------------------------
    // 5. Button Ripple Effect
    // -------------------------------------------------------------------------
    document.querySelectorAll('.btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            const rect = this.getBoundingClientRect();
            const circle = document.createElement('span');
            const diameter = Math.max(rect.width, rect.height);
            const radius = diameter / 2;

            circle.style.width = circle.style.height = `${diameter}px`;
            circle.style.left = `${e.clientX - rect.left - radius}px`;
            circle.style.top = `${e.clientY - rect.top - radius}px`;
            circle.classList.add('ripple');

            const existingRipple = this.querySelector('.ripple');
            if (existingRipple) existingRipple.remove();

            this.appendChild(circle);
            setTimeout(() => circle.remove(), 600);
        });
    });

    // -------------------------------------------------------------------------
    // 6. Toast Notifications Auto-Dismissal
    // -------------------------------------------------------------------------
    const toastItems = document.querySelectorAll('.toast-item');
    toastItems.forEach(toast => {
        const closeBtn = toast.querySelector('.toast-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                toast.classList.add('dismissing');
                setTimeout(() => toast.remove(), 350);
            });
        }

        // Auto-dismiss after 6 seconds
        setTimeout(() => {
            if (toast && toast.parentElement) {
                toast.classList.add('dismissing');
                setTimeout(() => toast.remove(), 350);
            }
        }, 6000);
    });

    // -------------------------------------------------------------------------
    // 7. Password Visibility Toggle (Show / Hide Password)
    // -------------------------------------------------------------------------
    document.querySelectorAll('.password-toggle-btn').forEach(toggleBtn => {
        toggleBtn.addEventListener('click', () => {
            const input = toggleBtn.closest('.input-with-icon').querySelector('input');
            if (!input) return;

            const isPassword = input.getAttribute('type') === 'password';
            input.setAttribute('type', isPassword ? 'text' : 'password');
            toggleBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');

            // Toggle SVG icon paths
            toggleBtn.innerHTML = isPassword ?
                `<svg class="eye-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>` :
                `<svg class="eye-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
        });
    });

    // -------------------------------------------------------------------------
    // 8. Password Strength Meter (Register Page)
    // -------------------------------------------------------------------------
    const registerPasswordInput = document.querySelector('form[action*="register"] #password');
    const strengthBarFill = document.getElementById('strengthBarFill');
    const strengthTextValue = document.getElementById('strengthTextValue');

    if (registerPasswordInput && strengthBarFill && strengthTextValue) {
        registerPasswordInput.addEventListener('input', () => {
            const val = registerPasswordInput.value;
            let score = 0;

            if (val.length >= 6) score += 25;
            if (val.length >= 10) score += 25;
            if (/[0-9]/.test(val)) score += 25;
            if (/[^A-Za-z0-9]/.test(val) || /[A-Z]/.test(val)) score += 25;

            strengthBarFill.style.width = `${score}%`;

            if (score <= 25) {
                strengthBarFill.style.backgroundColor = 'var(--rose-400)';
                strengthTextValue.textContent = 'Weak';
                strengthTextValue.style.color = 'var(--rose-400)';
            } else if (score <= 50) {
                strengthBarFill.style.backgroundColor = 'var(--amber-400)';
                strengthTextValue.textContent = 'Fair';
                strengthTextValue.style.color = 'var(--amber-400)';
            } else if (score <= 75) {
                strengthBarFill.style.backgroundColor = 'var(--cyan-400)';
                strengthTextValue.textContent = 'Good';
                strengthTextValue.style.color = 'var(--cyan-400)';
            } else {
                strengthBarFill.style.backgroundColor = 'var(--emerald-400)';
                strengthTextValue.textContent = 'Strong';
                strengthTextValue.style.color = 'var(--emerald-400)';
            }
        });
    }

    // -------------------------------------------------------------------------
    // 9. Dashboard Progress Ring & Number Count-Up
    // -------------------------------------------------------------------------
    const progressRing = document.getElementById('progressRingCircle');
    if (progressRing) {
        const percentage = parseInt(progressRing.dataset.percentage || '0', 10);
        const radius = progressRing.r.baseVal.value;
        const circumference = 2 * Math.PI * radius;

        progressRing.style.strokeDasharray = `${circumference} ${circumference}`;
        progressRing.style.strokeDashoffset = `${circumference}`;

        setTimeout(() => {
            const offset = circumference - (percentage / 100) * circumference;
            progressRing.style.strokeDashoffset = `${offset}`;
        }, 300);
    }

    // Number Count-Up for Dashboard Stats
    document.querySelectorAll('.count-up').forEach(numEl => {
        const target = parseInt(numEl.dataset.target || numEl.textContent, 10);
        if (isNaN(target)) return;

        let start = 0;
        const duration = 1200;
        const startTime = performance.now();

        function step(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            numEl.textContent = Math.floor(progress * target);
            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                numEl.textContent = target;
            }
        }
        requestAnimationFrame(step);
    });

    // -------------------------------------------------------------------------
    // 10. Dashboard 3D Tilt & Locked Level Shake
    // -------------------------------------------------------------------------
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        document.querySelectorAll('.journey-card.tiltable').forEach(card => {
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;

                const rotateX = ((y - centerY) / centerY) * -5;
                const rotateY = ((x - centerX) / centerX) * 5;

                card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
            });

            card.addEventListener('mouseleave', () => {
                card.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg) translateY(0px)';
            });
        });
    }

    // Locked level shake on click
    document.querySelectorAll('.node-locked, .btn-locked-shake').forEach(lockedItem => {
        lockedItem.addEventListener('click', (e) => {
            const card = lockedItem.closest('.journey-node-row')?.querySelector('.journey-card') || lockedItem;
            card.classList.remove('shake-locked');
            void card.offsetWidth; // Trigger reflow
            card.classList.add('shake-locked');
            setTimeout(() => card.classList.remove('shake-locked'), 500);
        });
    });

    // -------------------------------------------------------------------------
    // 11. Landing Page Mock Chat Preview Animation
    // -------------------------------------------------------------------------
    const mockChatStream = document.getElementById('mockChatStream');
    if (mockChatStream) {
        const mockScript = [
            { sender: 'ai', text: 'Hi! Welcome to our English speaking practice club. What is your name?' },
            { sender: 'user', text: 'Hello! My name is Maya. I wants to speak fluent English.' },
            { sender: 'feedback', text: '⚠️ Corrected: "I want to speak fluent English." (Use base form with "I")' },
            { sender: 'ai', text: 'Nice to meet you, Maya! What do you enjoy doing in your free time?' }
        ];

        let msgIdx = 0;
        function renderNextMockMessage() {
            if (msgIdx >= mockScript.length) {
                // Pause and restart loop
                setTimeout(() => {
                    mockChatStream.innerHTML = '';
                    msgIdx = 0;
                    renderNextMockMessage();
                }, 4000);
                return;
            }

            const item = mockScript[msgIdx];
            const div = document.createElement('div');

            if (item.sender === 'ai') {
                div.className = 'mock-bubble mock-bubble-ai';
                div.textContent = item.text;
            } else if (item.sender === 'user') {
                div.className = 'mock-bubble mock-bubble-user';
                div.textContent = item.text;
            } else {
                div.className = 'mock-feedback-box';
                div.textContent = item.text;
            }

            mockChatStream.appendChild(div);
            msgIdx++;
            setTimeout(renderNextMockMessage, 1800);
        }

        renderNextMockMessage();
    }

    // -------------------------------------------------------------------------
    // 12. Multi-Step Profile Wizard (Setup Page)
    // -------------------------------------------------------------------------
    const profileWizardForm = document.getElementById('profileWizardForm');
    if (profileWizardForm) {
        const steps = profileWizardForm.querySelectorAll('.wizard-step-pane');
        const nodes = document.querySelectorAll('.wizard-step-node');
        const progressFill = document.getElementById('wizardProgressFill');
        const nextBtns = profileWizardForm.querySelectorAll('.btn-wizard-next');
        const prevBtns = profileWizardForm.querySelectorAll('.btn-wizard-prev');

        let currentStepIndex = 0;

        function updateWizardUI() {
            steps.forEach((pane, idx) => {
                pane.classList.toggle('active', idx === currentStepIndex);
            });

            nodes.forEach((node, idx) => {
                node.classList.toggle('active', idx === currentStepIndex);
                node.classList.toggle('completed', idx < currentStepIndex);
            });

            if (progressFill) {
                const percent = ((currentStepIndex + 1) / steps.length) * 100;
                progressFill.style.width = `${percent}%`;
            }
        }

        nextBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const currentPane = steps[currentStepIndex];
                const checkedRadio = currentPane.querySelector('input[type="radio"]:checked');

                if (!checkedRadio) {
                    alert('Please select an option before continuing.');
                    return;
                }

                if (currentStepIndex < steps.length - 1) {
                    currentStepIndex++;
                    updateWizardUI();
                }
            });
        });

        prevBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                if (currentStepIndex > 0) {
                    currentStepIndex--;
                    updateWizardUI();
                }
            });
        });
    }

});
