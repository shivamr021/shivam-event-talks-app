// App State
const state = {
    allReleases: [],
    filteredReleases: [],
    activeFilter: 'all',
    searchQuery: '',
    selectedRelease: null,
    
    // Dynamic tweet templates helper
    tweetTemplates: {
        highlight: (r) => {
            const clean = r.plainText.replace(/\s+/g, ' ').trim();
            const prefix = `🚀 New BigQuery Feature (${r.date}):\n\n`;
            const suffix = `\n\nRead more: ${r.link}`;
            const maxBodyLength = 280 - prefix.length - suffix.length;
            const body = clean.length > maxBodyLength ? clean.substring(0, maxBodyLength - 3) + '...' : clean;
            return `${prefix}${body}${suffix}`;
        },
        alert: (r) => {
            const clean = r.plainText.replace(/\s+/g, ' ').trim();
            const prefix = `⚠️ BigQuery ${r.type} Alert (${r.date}):\n\n`;
            const suffix = `\n\nDetails: ${r.link}`;
            const maxBodyLength = 280 - prefix.length - suffix.length;
            const body = clean.length > maxBodyLength ? clean.substring(0, maxBodyLength - 3) + '...' : clean;
            return `${prefix}${body}${suffix}`;
        },
        brief: (r) => {
            const clean = r.plainText.replace(/\s+/g, ' ').trim();
            const prefix = `📢 BigQuery Update:\n\n`;
            const suffix = `\n\n#GoogleCloud #BigQuery`;
            const maxBodyLength = 280 - prefix.length - suffix.length;
            const body = clean.length > maxBodyLength ? clean.substring(0, maxBodyLength - 3) + '...' : clean;
            return `${prefix}${body}${suffix}`;
        },
        minimal: (r) => {
            return `BigQuery release notes for ${r.date}:\n\n${r.link}`;
        }
    }
};

// Strip HTML tags and format text
function stripHtml(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    // Add bullets to list items for nicer text formatting
    const lis = tempDiv.querySelectorAll('li');
    lis.forEach(li => {
        li.textContent = '• ' + li.textContent + '\n';
    });
    
    return tempDiv.textContent || tempDiv.innerText || '';
}

// Fetch Release Notes
async function fetchReleases(refresh = false) {
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const loadingState = document.getElementById('loading-state');
    const notesList = document.getElementById('notes-list');
    const emptyState = document.getElementById('empty-state');
    
    if (refresh) {
        refreshBtn.disabled = true;
        refreshIcon.classList.add('fa-spin-fast');
    } else {
        loadingState.classList.remove('hidden');
        notesList.classList.add('hidden');
        emptyState.classList.add('hidden');
    }
    
    try {
        const url = `/api/releases${refresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Network response was not ok');
        const data = await response.json();
        
        if (data.success) {
            state.allReleases = data.entries.map(entry => ({
                ...entry,
                plainText: stripHtml(entry.content)
            }));
            
            updateCacheIndicator(data.source, data.entries[0]?.cached_at);
            renderStats();
            applyFiltersAndSearch();
            
            if (refresh) {
                showToast(data.source === 'live' ? 'Refreshed live from Google!' : 'Loaded cache successfully.');
            }
        } else {
            showToast('Error parsing feed: ' + data.error);
        }
    } catch (error) {
        console.error('Fetch error:', error);
        showToast('Error: Could not retrieve release notes.');
    } finally {
        if (refresh) {
            refreshBtn.disabled = false;
            refreshIcon.classList.remove('fa-spin-fast');
        } else {
            loadingState.classList.add('hidden');
        }
    }
}

// Cache Status Label Updater
function updateCacheIndicator(source, timestamp) {
    const indicator = document.getElementById('cache-indicator');
    const textEl = document.getElementById('cache-status-text');
    
    if (!timestamp) {
        indicator.className = 'cache-badge stale';
        textEl.textContent = 'Offline';
        return;
    }
    
    const now = Math.floor(Date.now() / 1000);
    const ageSeconds = now - Math.floor(timestamp);
    
    if (source === 'live' || ageSeconds < 10) {
        indicator.className = 'cache-badge';
        textEl.innerHTML = '<i class="fa-solid fa-circle" style="color:#10b981"></i> Live feed data';
    } else {
        indicator.className = 'cache-badge stale';
        const ageMinutes = Math.floor(ageSeconds / 60);
        if (ageMinutes === 0) {
            textEl.innerHTML = '<i class="fa-solid fa-circle" style="color:#f59e0b"></i> Cached just now';
        } else if (ageMinutes < 60) {
            textEl.innerHTML = `<i class="fa-solid fa-circle" style="color:#f59e0b"></i> Cached ${ageMinutes}m ago`;
        } else {
            const ageHours = Math.floor(ageMinutes / 60);
            textEl.innerHTML = `<i class="fa-solid fa-circle" style="color:#f59e0b"></i> Cached ${ageHours}h ago`;
        }
    }
}

// Compute and render dashboard stats
function renderStats() {
    const total = state.allReleases.length;
    const features = state.allReleases.filter(r => r.type === 'Feature').length;
    const issues = state.allReleases.filter(r => r.type === 'Issue').length;
    const others = total - features - issues;
    
    document.getElementById('count-all').textContent = total;
    document.getElementById('count-features').textContent = features;
    document.getElementById('count-issues').textContent = issues;
    document.getElementById('count-others').textContent = others;
}

// Filter and Search notes
function applyFiltersAndSearch() {
    const searchInput = document.getElementById('search-input');
    const query = searchInput.value.toLowerCase().trim();
    state.searchQuery = query;
    
    state.filteredReleases = state.allReleases.filter(release => {
        // Category Filter
        const matchesCategory = 
            state.activeFilter === 'all' ||
            (state.activeFilter === 'Feature' && release.type === 'Feature') ||
            (state.activeFilter === 'Issue' && release.type === 'Issue') ||
            (state.activeFilter === 'Deprecation' && release.type === 'Deprecation') ||
            (state.activeFilter === 'Other' && release.type !== 'Feature' && release.type !== 'Issue' && release.type !== 'Deprecation');
            
        // Search Query Match (across Type, Date, Content)
        const matchesSearch = 
            !query ||
            release.type.toLowerCase().includes(query) ||
            release.date.toLowerCase().includes(query) ||
            release.plainText.toLowerCase().includes(query);
            
        return matchesCategory && matchesSearch;
    });
    
    renderReleases();
}

// Render cards list
function renderReleases() {
    const container = document.getElementById('notes-list');
    const emptyState = document.getElementById('empty-state');
    
    container.innerHTML = '';
    
    if (state.filteredReleases.length === 0) {
        container.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    container.classList.remove('hidden');
    
    state.filteredReleases.forEach(release => {
        const card = document.createElement('div');
        const typeClass = release.type.toLowerCase().replace(' ', '-');
        card.className = `note-card card card-${typeClass}`;
        
        let badgeClass = 'badge-other';
        if (release.type === 'Feature') badgeClass = 'badge-feature';
        else if (release.type === 'Issue') badgeClass = 'badge-issue';
        else if (release.type === 'Deprecation') badgeClass = 'badge-deprecation';
        
        card.innerHTML = `
            <div class="note-header">
                <div class="note-meta">
                    <span class="badge ${badgeClass}">${release.type}</span>
                    <span class="date-text">${release.date}</span>
                </div>
                <div class="note-actions">
                    <a href="${release.link}" target="_blank" class="action-btn" title="View Official Release Notes">
                        <i class="fa-solid fa-up-right-from-square"></i>
                    </a>
                    <button class="action-btn btn-copy-card-action" data-id="${release.id}" title="Copy Release Notes to Clipboard">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button class="action-btn btn-tweet-action" data-id="${release.id}" title="Compose and Tweet this update">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                </div>
            </div>
            <div class="note-body">
                ${release.content}
            </div>
        `;
        container.appendChild(card);
    });
    
    // Attach click events to the dynamic tweet buttons
    container.querySelectorAll('.btn-tweet-action').forEach(btn => {
        btn.addEventListener('click', () => {
            const releaseId = btn.getAttribute('data-id');
            openTweetComposer(releaseId);
        });
    });

    // Attach click events to the dynamic copy buttons
    container.querySelectorAll('.btn-copy-card-action').forEach(btn => {
        btn.addEventListener('click', () => {
            const releaseId = btn.getAttribute('data-id');
            copyCardToClipboard(releaseId, btn);
        });
    });
}

// Toast Notification helper
function showToast(message) {
    const toast = document.getElementById('toast');
    const msgEl = document.getElementById('toast-message');
    msgEl.textContent = message;
    
    toast.classList.remove('hidden');
    
    if (window.toastTimeout) {
        clearTimeout(window.toastTimeout);
    }
    
    window.toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// Modal open with details
function openTweetComposer(releaseId) {
    const release = state.allReleases.find(r => r.id === releaseId);
    if (!release) return;
    
    state.selectedRelease = release;
    
    const badgeEl = document.getElementById('modal-note-badge');
    const dateEl = document.getElementById('modal-note-date');
    const bodyEl = document.getElementById('modal-note-body');
    
    badgeEl.textContent = release.type;
    badgeEl.className = 'badge';
    if (release.type === 'Feature') badgeEl.classList.add('badge-feature');
    else if (release.type === 'Issue') badgeEl.classList.add('badge-issue');
    else if (release.type === 'Deprecation') badgeEl.classList.add('badge-deprecation');
    else badgeEl.classList.add('badge-other');
    
    dateEl.textContent = release.date;
    bodyEl.innerHTML = release.content;
    
    // Select default template matching type
    let defaultTemplate = 'highlight';
    if (release.type === 'Issue' || release.type === 'Deprecation') {
        defaultTemplate = 'alert';
    }
    
    document.querySelectorAll('.template-btn').forEach(btn => {
        if (btn.getAttribute('data-template') === defaultTemplate) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    // Set text
    const text = state.tweetTemplates[defaultTemplate](release);
    document.getElementById('tweet-textarea').value = text;
    
    updateCharCount();
    
    // Show Modal
    const modal = document.getElementById('tweet-modal');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

// Close Modal
function closeTweetComposer() {
    const modal = document.getElementById('tweet-modal');
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    state.selectedRelease = null;
}

// Live character limits indicator
function updateCharCount() {
    const textarea = document.getElementById('tweet-textarea');
    const charCountEl = document.getElementById('char-count');
    const progressBar = document.getElementById('char-progress');
    const warningEl = document.getElementById('char-warning');
    const len = textarea.value.length;
    
    charCountEl.textContent = len;
    
    const progress = Math.min((len / 280) * 100, 100);
    progressBar.style.width = `${progress}%`;
    
    if (len > 280) {
        progressBar.className = 'char-progress-fill danger';
        charCountEl.style.color = '#ef4444';
        warningEl.classList.remove('hidden');
    } else if (len > 240) {
        progressBar.className = 'char-progress-fill warning';
        charCountEl.style.color = '#f59e0b';
        warningEl.classList.add('hidden');
    } else {
        progressBar.className = 'char-progress-fill';
        charCountEl.style.color = 'inherit';
        warningEl.classList.add('hidden');
    }
}

// Copy Release Card plainText to Clipboard
async function copyCardToClipboard(releaseId, btn) {
    const release = state.allReleases.find(r => r.id === releaseId);
    if (!release) return;
    
    const textToCopy = `BigQuery Release (${release.date}) - ${release.type}\n\n${release.plainText}\n\nRead more: ${release.link}`;
    try {
        await navigator.clipboard.writeText(textToCopy);
        showToast('Copied release to clipboard!');
        
        // Visual feedback micro-animation on the button
        const icon = btn.querySelector('i');
        icon.className = 'fa-solid fa-check';
        icon.style.color = 'var(--color-feature)';
        
        setTimeout(() => {
            icon.className = 'fa-regular fa-copy';
            icon.style.color = '';
        }, 1500);
    } catch (err) {
        showToast('Failed to copy to clipboard.');
    }
}

// Export releases in filtered view to CSV file
function exportToCSV() {
    const dataToExport = state.filteredReleases.length > 0 ? state.filteredReleases : state.allReleases;
    if (dataToExport.length === 0) {
        showToast('No releases available to export.');
        return;
    }
    
    const headers = ['Date', 'Type', 'Link', 'Content'];
    const rows = dataToExport.map(r => {
        const escapeCSV = (text) => {
            if (text === null || text === undefined) return '';
            const stringified = String(text);
            return '"' + stringified.replace(/"/g, '""').trim() + '"';
        };
        return [
            escapeCSV(r.date),
            escapeCSV(r.type),
            escapeCSV(r.link),
            escapeCSV(r.plainText)
        ].join(',');
    });
    
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    const timestamp = new Date().toISOString().split('T')[0];
    link.setAttribute('href', url);
    link.setAttribute('download', `bigquery_releases_${timestamp}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast(`Exported ${dataToExport.length} updates to CSV!`);
}

// Setup Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initial Feed Fetch
    fetchReleases();
    
    // 2. Refresh Button click
    document.getElementById('refresh-btn').addEventListener('click', () => {
        fetchReleases(true);
    });
    
    // 3. Search input live search
    document.getElementById('search-input').addEventListener('input', applyFiltersAndSearch);
    
    // 4. Filters Pill Toggles
    const filterPills = document.querySelectorAll('.filter-pill');
    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            state.activeFilter = pill.getAttribute('data-filter');
            applyFiltersAndSearch();
        });
    });
    
    // 5. Tweet Template buttons toggling
    const templateBtns = document.querySelectorAll('.template-btn');
    templateBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            templateBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const templateKey = btn.getAttribute('data-template');
            if (state.selectedRelease && state.tweetTemplates[templateKey]) {
                const text = state.tweetTemplates[templateKey](state.selectedRelease);
                document.getElementById('tweet-textarea').value = text;
                updateCharCount();
            }
        });
    });
    
    // 6. Textarea manual edit char count listener
    document.getElementById('tweet-textarea').addEventListener('input', updateCharCount);
    
    // 7. Modal Closing
    document.getElementById('close-modal').addEventListener('click', closeTweetComposer);
    document.getElementById('tweet-modal').addEventListener('click', (e) => {
        if (e.target.id === 'tweet-modal') {
            closeTweetComposer();
        }
    });
    
    // 8. Copy to Clipboard
    document.getElementById('copy-tweet-btn').addEventListener('click', async () => {
        const text = document.getElementById('tweet-textarea').value;
        try {
            await navigator.clipboard.writeText(text);
            showToast('Copied to clipboard!');
        } catch (err) {
            showToast('Could not copy to clipboard.');
        }
    });
    
    // 9. Tweet Intent (Post to X)
    document.getElementById('post-tweet-btn').addEventListener('click', () => {
        const text = document.getElementById('tweet-textarea').value;
        const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    });

    // 10. Export to CSV click listener
    const exportBtn = document.getElementById('export-csv-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportToCSV);
    }

    // 11. Theme switch change listener & initialization
    const themeCheckbox = document.getElementById('theme-checkbox');
    const savedTheme = localStorage.getItem('theme');
    
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        if (themeCheckbox) {
            themeCheckbox.checked = true;
        }
    }
    
    if (themeCheckbox) {
        themeCheckbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                document.body.classList.add('light-theme');
                localStorage.setItem('theme', 'light');
                showToast('Light theme enabled');
            } else {
                document.body.classList.remove('light-theme');
                localStorage.setItem('theme', 'dark');
                showToast('Dark theme enabled');
            }
        });
    }
});
