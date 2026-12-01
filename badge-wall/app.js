let directories = [];
let selectedDirectories = new Set();
let allDirectoryInputs = {};
let currentTheme = 'light';
let currentBg = '#040128';       // hex color or 'transparent'; default = brand navy
let badgeBackdrop = true;        // soft tile behind each badge

// Custom badges storage
let customBadges = [];
let nextCustomBadgeId = 1;

// Prefill examples: a small ready-made wall so the preview reads as a
// finished product the moment the page opens.
const PREFILL_EXAMPLES = [
    { id: "toolseekr", url: "https://toolseekr.com" },
    { id: "producthunt", url: "https://www.producthunt.com" },
    { id: "startupfame", url: "https://startupfa.me" }
];

// Initialize the app
async function init() {
    showLoadingSpinner(true);
    await loadDirectories();
    showLoadingSpinner(false);
    applyPrefillExample();
    renderDirectories();
    setupEventListeners();
    updatePreview();
    updateBadgeCounter();
}

// Show/hide loading spinner
function showLoadingSpinner(show) {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) {
        spinner.style.display = show ? 'flex' : 'none';
    }
}

// Load directories from JSON
async function loadDirectories() {
    try {
        const res = await fetch('/badge-wall/directories.json');
        if (!res.ok) throw new Error('Failed to load directories.json');
        directories = await res.json();
    } catch (err) {
        console.error('Error loading directories:', err);
        directories = [];
    }
}

// Prefill logic for initial example
function applyPrefillExample() {
    for (const example of PREFILL_EXAMPLES) {
        if (!directories.find(d => d.id === example.id)) continue;
        selectedDirectories.add(example.id);
        allDirectoryInputs[example.id] = example.url;
    }
}

// 🔧 FIX #1: URL Normalization - Handles all edge cases
function normalizeUrl(url) {
    if (!url) return '';
    
    // Trim whitespace
    url = url.trim();
    if (!url) return '';
    
    // If already has protocol (http:// or https://), leave it alone
    if (url.match(/^https?:\/\//i)) {
        return url;
    }
    
    // Otherwise, add https://
    return 'https://' + url;
}

// Validate URL matches directory domain
function validateDirectoryURL(url, domain) {
    if (!url || !domain) return { valid: true, warning: '' };
    
    url = url.trim();
    if (!url) return { valid: true, warning: '' };
    
    // Normalize URL before validation
    const normalizedUrl = normalizeUrl(url);
    
    try {
        const urlObj = new URL(normalizedUrl);
        const hostname = urlObj.hostname.toLowerCase();
        const expectedDomain = domain.toLowerCase();
        
        const cleanHostname = hostname.replace(/^www\./, '');
        const cleanExpected = expectedDomain.replace(/^www\./, '');
        
        const isValid = cleanHostname === cleanExpected || 
                       cleanHostname.endsWith('.' + cleanExpected);
        
        if (!isValid) {
            return {
                valid: false,
                warning: `This doesn't look like a ${domain} URL`
            };
        }
        
        return { valid: true, warning: '' };
    } catch (err) {
        if (url.includes('.')) {
            return {
                valid: false,
                warning: 'Invalid URL format'
            };
        }
        return { valid: true, warning: '' };
    }
}

// Render directory selection
function renderDirectories(filterText = '') {
    const grid = document.getElementById('directoriesGrid');
    if (!grid) return;

    const filteredDirs = directories.filter(dir =>
        dir.name.toLowerCase().includes(filterText.toLowerCase())
    );

    let gridHTML = '';

    // 1. Add a custom badge Button (always first)
    gridHTML += `
        <div class="directory-item add-custom-badge-card" id="addCustomBadgeBtn">
            <div class="add-badge-content">
                <div class="add-badge-icon">
                    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                        <circle cx="16" cy="16" r="14" stroke="currentColor" stroke-width="2" opacity="0.3"/>
                        <path d="M16 10v12M10 16h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <div class="add-badge-text">Add a custom badge</div>
                <div class="add-badge-subtitle">Awards, press, achievements</div>
            </div>
        </div>
    `;

    // 2. Custom Badge Cards (REVERSED so newest appears after button)
    gridHTML += [...customBadges].reverse().map(badge => `
        <div class="directory-item custom-badge-card selected" data-id="${badge.id}">
            <div class="directory-header">
                <button class="remove-badge-btn" data-id="${badge.id}" title="Remove badge">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </button>
            </div>
            <div class="input-wrapper">
                <svg class="input-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                    <polyline points="21 15 16 10 5 21"></polyline>
                </svg>
                <input 
                    type="url" 
                    class="directory-url custom-badge-image" 
                    placeholder="Image URL (e.g., logo.png)"
                    data-id="${badge.id}"
                    value="${badge.imageUrl || ''}"
                >
            </div>
            <div class="input-wrapper">
                <svg class="input-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                </svg>
                <input 
                    type="url" 
                    class="directory-url custom-badge-url" 
                    placeholder="Link URL (optional)"
                    data-id="${badge.id}"
                    value="${badge.url || ''}"
                >
            </div>
        </div>
    `).join('');

    // 3. Directory Cards
    gridHTML += filteredDirs.map(dir => {
        const isSelected = selectedDirectories.has(dir.id);
        const inputValue = allDirectoryInputs[dir.id] || '';
        const selectedClass = isSelected ? 'selected' : '';
        
        const validation = validateDirectoryURL(inputValue, dir.domain);
        const warningClass = !validation.valid ? 'has-warning' : '';

        return `
        <div class="directory-item ${selectedClass}" data-id="${dir.id}">
                <div class="directory-header">
                    <div class="directory-logo">
                        <img src="https://www.google.com/s2/favicons?sz=64&domain=${dir.domain}" 
                            alt="" 
                            style="width:24px; height:24px; border-radius:4px; display:block;">
                    </div>
                    <div class="directory-name">${dir.name}</div>
                </div>
                <div class="input-wrapper ${warningClass}">
                    <input 
                        type="url" 
                        class="directory-url" 
                        placeholder="Paste your ${dir.name} profile URL"
                        data-id="${dir.id}"
                        value="${inputValue}"
                    >
                    ${!validation.valid ? `
                        <span class="warning-icon" title="${validation.warning}">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                <path d="M8 1L1 14h14L8 1z" fill="#F59E0B"/>
                                <path d="M8 6v4M8 11v1" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
                            </svg>
                        </span>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');

    grid.innerHTML = gridHTML;

    attachInputListeners();
    attachCustomBadgeListeners();
}

function attachInputListeners() {
    document.querySelectorAll('.directory-url:not(.custom-badge-image):not(.custom-badge-url)').forEach(input => {
        input.addEventListener('input', (e) => {
            const dirId = e.target.dataset.id;
            const item = e.target.closest('.directory-item');
            allDirectoryInputs[dirId] = e.target.value;

            if (e.target.value.trim()) {
                selectedDirectories.add(dirId);
                item.classList.add('selected');
            } else {
                selectedDirectories.delete(dirId);
                item.classList.remove('selected');
            }
            
            updatePreview();
            updateBadgeCounter();
        });

        input.addEventListener('blur', (e) => {
            const dirId = e.target.dataset.id;
            const dir = directories.find(d => d.id === dirId);
            let url = e.target.value;
            const wrapper = e.target.closest('.input-wrapper');
            
            if (!dir) return;
            
            if (url && url.trim()) {
                const normalized = normalizeUrl(url);
                e.target.value = normalized;
                allDirectoryInputs[dirId] = normalized;
                url = normalized;
            }
            
            const validation = validateDirectoryURL(url, dir.domain);
            
            const existingWarning = wrapper.querySelector('.warning-icon');
            if (existingWarning) {
                existingWarning.remove();
            }
            
            if (!validation.valid && url.trim()) {
                wrapper.classList.add('has-warning');
                
                const warningIcon = document.createElement('span');
                warningIcon.className = 'warning-icon';
                warningIcon.title = validation.warning;
                warningIcon.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path d="M8 1L1 14h14L8 1z" fill="#F59E0B"/>
                        <path d="M8 6v4M8 11v1" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
                    </svg>
                `;
                
                wrapper.appendChild(warningIcon);
            } else {
                wrapper.classList.remove('has-warning');
            }
        });
    });
}

function attachCustomBadgeListeners() {
    document.getElementById('addCustomBadgeBtn')?.addEventListener('click', addCustomBadge);
    
    document.querySelectorAll('.custom-badge-image').forEach(input => {
        input.addEventListener('input', (e) => {
            updateCustomBadgeField(e.target.dataset.id, 'imageUrl', e.target.value);
        });
    });
    
    document.querySelectorAll('.custom-badge-url').forEach(input => {
        input.addEventListener('input', (e) => {
            updateCustomBadgeField(e.target.dataset.id, 'url', e.target.value);
        });
        
        input.addEventListener('blur', (e) => {
            if (e.target.value && e.target.value.trim()) {
                const normalized = normalizeUrl(e.target.value);
                e.target.value = normalized;
                updateCustomBadgeField(e.target.dataset.id, 'url', normalized);
            }
        });
    });
    
    document.querySelectorAll('.remove-badge-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeCustomBadge(e.currentTarget.dataset.id);
        });
    });
}

function addCustomBadge() {
    const badge = {
        id: `custom_${nextCustomBadgeId++}`,
        imageUrl: '',
        url: '',
        isCustom: true
    };
    
    customBadges.push(badge);
    renderDirectories();
    updatePreview();
    updateBadgeCounter();
}

function removeCustomBadge(badgeId) {
    customBadges = customBadges.filter(b => b.id !== badgeId);
    renderDirectories();
    updatePreview();
    updateBadgeCounter();
}

function updateCustomBadgeField(badgeId, field, value) {
    const badge = customBadges.find(b => b.id === badgeId);
    if (badge) {
        badge[field] = value;
        updatePreview();
        updateBadgeCounter();
    }
}

function resetSelections() {
    selectedDirectories.clear();
    allDirectoryInputs = {};
    customBadges = [];
    nextCustomBadgeId = 1;

    const searchInput = document.getElementById('directorySearch');
    if (searchInput) searchInput.value = '';

    renderDirectories();
    updatePreview();
    updateBadgeCounter();
}

function toggleHelp() {
    const helpToggle = document.getElementById('helpToggle');
    const helpContent = document.getElementById('helpContent');
    
    if (!helpToggle || !helpContent) return;
    
    const isActive = helpContent.classList.contains('active');
    
    if (isActive) {
        helpContent.classList.remove('active');
        helpToggle.classList.remove('active');
    } else {
        helpContent.classList.add('active');
        helpToggle.classList.add('active');
    }
}

function togglePreviewView(view) {
    const wrapper = document.getElementById('previewWrapper');
    const buttons = document.querySelectorAll('.preview-btn');
    
    if (!wrapper) return;
    
    wrapper.setAttribute('data-view', view);
    
    buttons.forEach(btn => {
        if (btn.dataset.view === view) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function updateBadgeCounter() {
    const counter = document.getElementById('badgeCounter');
    if (!counter) return;
    
    const directoryCount = Array.from(selectedDirectories)
        .filter(id => allDirectoryInputs[id] && allDirectoryInputs[id].trim())
        .length;
    
    const customCount = customBadges.filter(b => b.imageUrl && b.imageUrl.trim()).length;
    const totalCount = directoryCount + customCount;
    
    if (totalCount > 0) {
        counter.textContent = `${totalCount} badge${totalCount !== 1 ? 's' : ''} selected`;
        counter.style.display = 'inline-flex';
    } else {
        counter.style.display = 'none';
    }
}

function syncDualInput(sliderId, numberId) {
    const slider = document.getElementById(sliderId);
    const numberInput = document.getElementById(numberId);
    
    if (!slider || !numberInput) return;
    
    slider.addEventListener('input', (e) => {
        numberInput.value = e.target.value;
        updatePreview();
    });
    
    numberInput.addEventListener('input', (e) => {
        const value = parseInt(e.target.value) || 0;
        const min = parseInt(numberInput.min) || 0;
        const max = parseInt(numberInput.max) || 100;
        const clamped = Math.max(min, Math.min(max, value));
        
        slider.value = clamped;
        numberInput.value = clamped;
        updatePreview();
    });
}

function setupEventListeners() {
    // Restored: Directory search
    document.getElementById('directorySearch')?.addEventListener('input', (e) => {
        renderDirectories(e.target.value);
    });

    // Restored: Theme Selection Logic
    document.querySelectorAll('.theme-pill').forEach(pill => {
        pill.addEventListener('click', (e) => {
            document.querySelectorAll('.theme-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            currentTheme = pill.dataset.theme; // Updates the theme variable
            updatePreview();
        });
    });

    syncDualInput('iconSize', 'iconSizeNum');
    syncDualInput('padding', 'paddingNum');
    syncDualInput('borderRadius', 'borderRadiusNum');
    syncDualInput('spacing', 'spacingNum');
    syncDualInput('animationSpeed', 'animationSpeedNum');

    // Wall background: preset swatches + custom picker
    const swatchWrap = document.getElementById('bgSwatches');
    const customSwatch = swatchWrap?.querySelector('.bg-custom');
    const setActiveSwatch = (el) => {
        swatchWrap?.querySelectorAll('.bg-swatch').forEach(s => s.classList.remove('active'));
        el?.classList.add('active');
    };
    swatchWrap?.querySelectorAll('.bg-swatch[data-bg]').forEach(swatch => {
        swatch.addEventListener('click', () => {
            currentBg = swatch.dataset.bg;
            setActiveSwatch(swatch);
            updatePreview();
        });
    });
    document.getElementById('bgColor')?.addEventListener('input', (e) => {
        currentBg = e.target.value;
        if (customSwatch) customSwatch.style.background = e.target.value;
        setActiveSwatch(customSwatch);
        updatePreview();
    });

    // Badge backdrop toggle
    document.querySelectorAll('.backdrop-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            document.querySelectorAll('.backdrop-pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            badgeBackdrop = pill.dataset.backdrop !== 'off';
            updatePreview();
        });
    });

    document.getElementById('getEmbedButton')?.addEventListener('click', openEmbedModal);
    document.getElementById('clearButton')?.addEventListener('click', resetSelections);
    document.getElementById('helpToggle')?.addEventListener('click', toggleHelp);
    
    document.querySelectorAll('.preview-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            togglePreviewView(btn.dataset.view);
        });
    });
    
    document.getElementById('modalClose')?.addEventListener('click', closeEmbedModal);
    document.getElementById('modalOverlay')?.addEventListener('click', (e) => {
        if (e.target.id === 'modalOverlay') closeEmbedModal();
    });
    document.getElementById('copyCodeButton')?.addEventListener('click', copyCodeFromModal);
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeEmbedModal();
    });
}

function openEmbedModal() {
    const html = generateBadgeWallHTML();
    
    if (html.includes('Your badge wall will appear here')) {
        return;
    }
    
    const modal = document.getElementById('modalOverlay');
    const codeDisplay = document.getElementById('embedCode');
    
    if (!modal || !codeDisplay) return;
    
    codeDisplay.value = html;
    modal.style.display = 'flex';
    
    setTimeout(() => {
        modal.classList.add('active');
    }, 10);
}

function closeEmbedModal() {
    const modal = document.getElementById('modalOverlay');
    if (!modal) return;
    
    modal.classList.remove('active');
    
    setTimeout(() => {
        modal.style.display = 'none';
    }, 300);
}

async function copyCodeFromModal() {
    const codeDisplay = document.getElementById('embedCode');
    const copyButton = document.getElementById('copyCodeButton');
    
    if (!codeDisplay || !copyButton) return;
    
    try {
        await navigator.clipboard.writeText(codeDisplay.value);
        showCopySuccess(copyButton);
    } catch {
        codeDisplay.select();
        document.execCommand('copy');
        showCopySuccess(copyButton);
    }
}

function showCopySuccess(button) {
    const originalHTML = button.innerHTML;
    
    button.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Copied!
    `;
    button.classList.add('copied');
    
    setTimeout(() => {
        button.innerHTML = originalHTML;
        button.classList.remove('copied');
    }, 2000);
}

function updatePreview() {
    const preview = document.getElementById('previewSection');
    if (!preview) return;
    preview.innerHTML = generateBadgeWallHTML();
}

// Replace your entire generateBadgeWallHTML() function with this:
// ONLY scoping changes - no functionality changes

function generateBadgeWallHTML() {
    const iconSize = document.getElementById('iconSize')?.value || '45';
    const padding = document.getElementById('padding')?.value || '40';
    const borderRadius = document.getElementById('borderRadius')?.value || '15';
    const spacing = document.getElementById('spacing')?.value || '20';
    const animationSpeed = document.getElementById('animationSpeed')?.value || '100';

    const isTransparent = currentBg === 'transparent';
    const bgColor = isTransparent ? 'transparent' : currentBg;

    // Helper to determine if background is light or dark for the "Smart Shield"
    const isLightBg = (hexcolor) => {
        const r = parseInt(hexcolor.substr(1,2),16);
        const g = parseInt(hexcolor.substr(3,2),16);
        const b = parseInt(hexcolor.substr(5,2),16);
        return ((r*299)+(g*587)+(b*114))/1000 > 128;
    };
    // For a transparent wall we can't know the host background; the badge
    // theme is the best hint ("light" badges are made for light sites).
    const lightMode = isTransparent ? currentTheme === 'light' : isLightBg(bgColor);

    // Soft tile behind each badge (toggleable, adapts to light walls)
    const tileBg = badgeBackdrop
        ? (lightMode ? 'rgba(0, 0, 0, 0.045)' : 'rgba(255, 255, 255, 0.04)')
        : 'transparent';
    const tileHoverBg = badgeBackdrop
        ? (lightMode ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.1)')
        : 'transparent';
    const tilePadding = badgeBackdrop ? '0 20px' : '0 6px';

    // Attribution pill: a frosted overlay tinted from the wall itself, so it
    // blends with ANY background while the text flips for contrast.
    const attrBg = lightMode ? 'rgba(23, 18, 58, 0.06)' : 'rgba(255, 255, 255, 0.08)';
    const attrBgHover = lightMode ? 'rgba(23, 18, 58, 0.12)' : 'rgba(255, 255, 255, 0.16)';
    const attrBorder = lightMode ? 'rgba(23, 18, 58, 0.22)' : 'rgba(255, 255, 255, 0.28)';
    const attrBorderHover = lightMode ? 'rgba(23, 18, 58, 0.42)' : 'rgba(255, 255, 255, 0.5)';
    const attrText = lightMode ? '#1a1333' : '#ffffff';
    const attrShadow = lightMode ? '0 4px 14px rgba(23, 18, 58, 0.12)' : '0 4px 14px rgba(0, 0, 0, 0.3)';

    // Process directory badges
    const directoryBadges = Array.from(selectedDirectories)
        .map(id => {
            const dir = directories.find(d => d.id === id);
            const url = allDirectoryInputs[id];
            if (!dir) return null;
            const badgeSrc = dir.badges[currentTheme] || dir.badges['default'] || Object.values(dir.badges)[0];
            
            return { 
                ...dir, 
                url: normalizeUrl(url), 
                logo: `<div class="bw-px-item-inner">
                        <img src="${badgeSrc}" alt="${dir.name}" class="bw-px-badge-img" onload="this.classList.add('bw-px-loaded')" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                        <span class="bw-px-fallback-shield" style="display:none; background:${lightMode ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'}; color:${lightMode ? '#111' : '#fff'}; border:1px solid ${lightMode ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)'};">${dir.name}</span>
                       </div>`
            };
        })
        .filter(dir => dir && dir.url && dir.url.trim());
    
    // Process custom badges
    const validCustomBadges = customBadges
        .filter(badge => badge.imageUrl && badge.imageUrl.trim())
        .map(badge => ({
            ...badge,
            url: normalizeUrl(badge.url),
            logo: `<div class="bw-px-item-inner">
                    <img src="${badge.imageUrl}" alt="Badge" class="bw-px-badge-img" onload="this.classList.add('bw-px-loaded')" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                    <span class="bw-px-fallback-shield" style="display:none; background:${lightMode ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'}; color:${lightMode ? '#111' : '#fff'}; border:1px solid ${lightMode ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.2)'};">ACHIEVEMENT</span>
                   </div>`
        }));
    
    const allBadges = [...directoryBadges, ...validCustomBadges];

    if (allBadges.length === 0) {
        return `<div style="text-align:center;padding:60px;color:#8b8798;background:${bgColor};border-radius:${borderRadius}px;">Your badge wall will appear here</div>`;
    }

    // Steady speed, no gaps (2026-12-01). The strip moves at the same pixels per
    // second whatever the number of badges, so many badges no longer race and a
    // few no longer crawl. It slides by exactly one copy of the set, then starts
    // over, so the loop is seamless; enough copies are laid out that a wall up
    // to ~2000px wide is always full, and only 2 copies when the set is long
    // (before: always 12 copies, 289 KB of HTML for 38 badges).
    const estBadgeWidth = Math.min(180, Number(iconSize) * 4) + (badgeBackdrop ? 40 : 12) + Number(spacing);
    const setWidth = Math.max(1, allBadges.length) * estBadgeWidth;
    const repeatCount = Math.max(2, Math.ceil(2000 / setWidth) + 1);
    const pxPerSecond = 8 + Number(animationSpeed) * 0.5; // slider 1-100 -> 8.5-58 px/s
    const duration = Math.round(setWidth / pxPerSecond);
    const badgesHTML = allBadges.map(badge => {
        const link = badge.url && badge.url.trim() ? badge.url : '#';
        const hasUrl = badge.url && badge.url.trim();
        return `<${hasUrl ? 'a href="' + link + '"' : 'div'} class="bw-px-badge-item"${hasUrl ? ' target="_blank" rel="noopener noreferrer"' : ''}>${badge.logo}</${hasUrl ? 'a' : 'div'}>`;
    }).join('');

    const repeated = Array(repeatCount).fill(badgesHTML).join('');

    return `
<style>
/* 🔒 SCOPED STYLES - Prevents host site CSS interference */
.bw-px-badge-container { position: relative !important; width: 100% !important; box-sizing: border-box !important; }
.bw-px-badge-wall {
    display: flex !important;
    justify-content: center !important;
    padding: ${padding}px !important;
    background: ${bgColor} !important;
    border-radius: ${borderRadius}px !important;
    overflow: hidden !important;
    width: 100% !important;
    position: relative !important;
    box-sizing: border-box !important;
}

.bw-px-scroll-container { 
    overflow: hidden !important; 
    width: 100% !important; 
    mask-image: linear-gradient(to right, transparent, black 10%, black 90%, transparent) !important;
    -webkit-mask-image: linear-gradient(to right, transparent, black 10%, black 90%, transparent) !important;
}
.bw-px-scroll-container:hover .bw-px-scroll-wrapper { animation-play-state: paused !important; }

.bw-px-scroll-wrapper {
    display: flex !important;
    align-items: center !important;
    width: max-content !important;
    animation: bw-px-scroll ${duration}s linear infinite !important;
}

.bw-px-badge-item {
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    padding: ${tilePadding} !important;
    margin-right: ${spacing}px !important;
    height: calc(${iconSize}px + 30px) !important;
    border-radius: 12px !important;
    background: ${tileBg} !important;
    text-decoration: none !important;
    transition: all 0.3s ease !important;
    flex-shrink: 0 !important;
}

.bw-px-badge-item:hover {
    transform: translateY(-3px) !important;
    background: ${tileHoverBg} !important;
}

.bw-px-item-inner {
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    position: relative !important;
}

.bw-px-badge-img {
    height: ${iconSize}px !important;
    width: auto !important;
    max-width: 180px !important;
    display: block !important;
    object-fit: contain !important;
    opacity: 0 !important;
    transition: opacity 0.4s ease !important;
}
.bw-px-badge-img.bw-px-loaded { opacity: 1 !important; }
.bw-px-badge-img[style*="display: none"], 
.bw-px-badge-img[style*="display:none"] {
    width: 0 !important;
    height: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
}

.bw-px-fallback-shield {
    padding: 6px 12px !important;
    border-radius: 8px !important;
    font-size: 11px !important;
    font-weight: 800 !important;
    font-family: sans-serif !important;
    white-space: nowrap !important;
    text-transform: uppercase !important;
    align-items: center !important;
    justify-content: center !important;
}

/* The container reserves room for the half-overhanging attribution pill so
   the embed never overlaps the host site's own content below it. */
.bw-px-badge-container { padding-bottom: 14px !important; }

.bw-px-attribution {
    position: absolute !important;
    bottom: 0 !important;
    right: 16px !important;
    z-index: 10 !important;
}

.bw-px-attribution a {
    display: inline-flex !important;
    align-items: center !important;
    gap: 6px !important;
    padding: 6px 13px !important;
    background: ${attrBg} !important;
    backdrop-filter: blur(8px) saturate(180%) !important;
    -webkit-backdrop-filter: blur(8px) saturate(180%) !important;
    border-radius: 999px !important;
    border: 1px solid ${attrBorder} !important;
    font-size: 11px !important;
    font-weight: 600 !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    letter-spacing: 0.01em !important;
    color: ${attrText} !important;
    line-height: 1 !important;
    text-decoration: none !important;
    box-shadow: ${attrShadow} !important;
    transition: all 0.25s ease !important;
}

.bw-px-attribution a::before {
    content: "" !important;
    width: 6px !important;
    height: 6px !important;
    border-radius: 50% !important;
    background: #ffb938 !important;
    box-shadow: 0 0 6px 1px rgba(255, 185, 56, 0.7) !important;
    flex-shrink: 0 !important;
}

.bw-px-attribution a:hover {
    background: ${attrBgHover} !important;
    transform: translateY(-2px) !important;
    border-color: ${attrBorderHover} !important;
    box-shadow: 0 6px 18px rgba(139, 92, 246, 0.35) !important;
}

.bw-px-attribution svg { width: 11px !important; height: 11px !important; stroke: currentColor !important; }

@keyframes bw-px-scroll {
    0% { transform: translateX(0); }
    100% { transform: translateX(calc(-100% / ${repeatCount})); }
}

/* Respect the visitor's motion preference on the host site */
@media (prefers-reduced-motion: reduce) {
    .bw-px-scroll-wrapper { animation: none !important; }
}
</style>

<div class="bw-px-badge-container">
    <div class="bw-px-badge-wall">
        <div class="bw-px-scroll-container">
            <div class="bw-px-scroll-wrapper">
                ${repeated}
            </div>
        </div>
    </div>
    <div class="bw-px-attribution">
        <a href="https://toolseekr.com/badge-wall" target="_blank" rel="noopener" title="Create your own badge wall">
            Badge Wall by ToolSeekr
            <svg viewBox="0 0 12 12" fill="none" stroke-width="1.5" stroke-linecap="round">
                <path d="M3 9L9 3M9 3H5M9 3V7"/>
            </svg>
        </a>
    </div>
</div>`;
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}