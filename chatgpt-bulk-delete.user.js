
// ==UserScript==
// @name         ChatGPT Bulk Delete
// @namespace    chatgpt-bulk-delete
// @version      2.9.4
// @updateURL    https://raw.githubusercontent.com/PenguinSoupX/chatgpt-bulk-delete/master/chatgpt-bulk-delete.user.js
// @downloadURL  https://raw.githubusercontent.com/PenguinSoupX/chatgpt-bulk-delete/master/chatgpt-bulk-delete.user.js
// @description  Searchable conversation list with pagination-aware full-history scanning and safe bulk deletion.
// @match        https://chatgpt.com/*
// @grant        none
// ==/UserScript==

(() => {
    'use strict';

    if (window.__chatGPTBulkDeleteV294) return;
    window.__chatGPTBulkDeleteV294 = true;

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    let selected = new Map();
    let conversationCache = new Map();
    let historyDiscovered = new Set();

    let running = false;
    let stopped = false;
    let scanning = false;
    let sortOrder = 'newest';

    // --------------------------------------------------
    // PANEL
    // --------------------------------------------------

    const panel = document.createElement('div');
    panel.id = 'cg-bulk-delete-panel';

    panel.innerHTML = `
        <div class="cg-header">
            <div>
                <div class="cg-title">ChatGPT Bulk Delete</div>
                <div class="cg-subtitle">Manage your conversations</div>
            </div>
            <div class="cg-header-actions">
                <span class="cg-version">v2.9.4</span>
                <button id="cg-close" class="cg-close"
                    title="Hide Bulk Delete" aria-label="Hide Bulk Delete">×</button>
            </div>
        </div>

        <div class="cg-counter">
            <span>Selected conversations</span>
            <strong id="cg-count">0</strong>
        </div>

        <div class="cg-columns">
            <section class="cg-column">
                <div class="cg-section-heading">
                    <span>All Conversations</span>
                    <span id="cg-total" class="cg-muted">0 found</span>
                </div>

                <div class="cg-scan-buttons">
                    <button id="cg-scan" class="cg-button cg-primary">Fast scan</button>
                    <button id="cg-full-scan" class="cg-button cg-secondary">Full history scan</button>
                </div>

                <input id="cg-search" class="cg-search" type="search"
                    placeholder="Search conversations..." autocomplete="off">

                <select id="cg-sort" class="cg-sort">
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="az">Alphabetical (A–Z)</option>
                    <option value="za">Alphabetical (Z–A)</option>
                </select>

                <button id="cg-select" class="cg-button cg-secondary cg-wide">Select all</button>
                <div id="cg-list" class="cg-list"></div>
            </section>

            <section class="cg-column">
                <div class="cg-section-heading">
                    <span>Your Selection</span>
                    <span id="cg-selected-total" class="cg-muted">0 selected</span>
                </div>

                <button id="cg-clear" class="cg-button cg-secondary cg-wide">Clear all</button>
                <div id="cg-selected" class="cg-list"></div>
            </section>
        </div>

        <div class="cg-actions">
            <button id="cg-delete" class="cg-button cg-danger">Delete selected</button>
            <button id="cg-stop" class="cg-button cg-secondary">STOP</button>
        </div>

        <div id="cg-status" class="cg-status">Ready. Run a fast scan to begin.</div>
    `;

    // --------------------------------------------------
    // FLOATING REOPEN BUTTON
    // --------------------------------------------------

    const reopenButton = document.createElement('button');
    reopenButton.id = 'cg-bulk-delete-reopen';
    reopenButton.type = 'button';
    reopenButton.setAttribute('aria-label', 'Open ChatGPT Bulk Delete');
    reopenButton.title = 'Open ChatGPT Bulk Delete';

    reopenButton.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
            aria-hidden="true">
            <path d="M3 6h18"/>
            <path d="M8 6V4h8v2"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v5"/>
            <path d="M14 11v5"/>
        </svg>
    `;

    // --------------------------------------------------
    // CSS
    // --------------------------------------------------

    const css = document.createElement('style');

    css.textContent = `
        #cg-bulk-delete-panel {
            position: fixed;
            top: 18px;
            right: 18px;
            z-index: 999999;
            width: 650px;
            max-width: calc(100vw - 40px);
            max-height: 95vh;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            color: #eee;
            background: #171717;
            border: 1px solid #444;
            border-radius: 13px;
            box-shadow: 0 8px 35px rgba(0,0,0,.55);
            font-family: Arial, sans-serif;
            font-size: 13px;
        }

        #cg-bulk-delete-panel * { box-sizing: border-box; }

        #cg-bulk-delete-panel .cg-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 15px 17px;
            border-bottom: 1px solid #333;
        }

        #cg-bulk-delete-panel .cg-title {
            font-size: 17px;
            font-weight: 700;
        }

        #cg-bulk-delete-panel .cg-subtitle {
            margin-top: 4px;
            color: #999;
            font-size: 11px;
        }

        #cg-bulk-delete-panel .cg-header-actions {
            display: flex;
            align-items: center;
            gap: 9px;
        }

        #cg-bulk-delete-panel .cg-version {
            padding: 5px 9px;
            color: #bbb;
            background: #303030;
            border-radius: 6px;
            font-size: 11px;
        }

        #cg-bulk-delete-panel .cg-close {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 29px;
            height: 29px;
            padding: 0;
            border: 1px solid #484848;
            border-radius: 7px;
            color: #bbb;
            background: #303030;
            font-size: 22px;
            line-height: 1;
            cursor: pointer;
        }

        #cg-bulk-delete-panel .cg-close:hover {
            color: white;
            background: #922f2f;
            border-color: #b84949;
        }

        #cg-bulk-delete-reopen {
            position: fixed;
            right: 22px;
            bottom: 95px;
            z-index: 999999;
            display: none;
            align-items: center;
            justify-content: center;
            width: 55px;
            height: 55px;
            padding: 0;
            border: 1px solid #555;
            border-radius: 50%;
            color: #fff;
            background: #2d2d2d;
            box-shadow: 0 4px 15px rgba(0,0,0,.4);
            cursor: pointer;
            transition: transform .2s, background .2s, border-color .2s;
        }

        #cg-bulk-delete-reopen:hover {
            transform: scale(1.08);
            background: #3a3a3a;
            border-color: #606060;
        }

        #cg-bulk-delete-reopen:active { transform: scale(.96); }

        #cg-bulk-delete-reopen svg {
            display: block;
            width: 30px;
            height: 30px;
            flex-shrink: 0;
            stroke: #fff;
        }

        #cg-bulk-delete-panel .cg-counter {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 10px 17px;
            background: #202020;
            border-bottom: 1px solid #333;
        }

        #cg-bulk-delete-panel .cg-counter strong {
            font-size: 16px;
            color: #8ab4f8;
        }

        #cg-bulk-delete-panel .cg-columns {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            padding: 13px;
            min-height: 0;
            overflow: hidden;
        }

        #cg-bulk-delete-panel .cg-column {
            display: flex;
            flex-direction: column;
            min-width: 0;
            min-height: 150px;
            overflow: hidden;
        }

        #cg-bulk-delete-panel .cg-section-heading {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 5px;
            margin-bottom: 9px;
            font-weight: 700;
        }

        #cg-bulk-delete-panel .cg-muted {
            color: #999;
            font-size: 11px;
            font-weight: 400;
        }

        #cg-bulk-delete-panel .cg-scan-buttons {
            display: flex;
            gap: 6px;
            margin-bottom: 7px;
        }

        #cg-bulk-delete-panel .cg-button {
            border: 1px solid #484848;
            border-radius: 7px;
            padding: 8px 10px;
            color: #eee;
            background: #303030;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
            transition: background .15s;
        }

        #cg-bulk-delete-panel .cg-button:hover:not(:disabled) {
            background: #444;
        }

        #cg-bulk-delete-panel .cg-button:disabled {
            opacity: .45;
            cursor: not-allowed;
        }

        #cg-bulk-delete-panel .cg-primary {
            background: #245a91;
            border-color: #3576b8;
        }

        #cg-bulk-delete-panel .cg-primary:hover:not(:disabled) {
            background: #3276b8;
        }

        #cg-bulk-delete-panel .cg-secondary { background: #303030; }

        #cg-bulk-delete-panel .cg-danger {
            background: #922f2f;
            border-color: #b84949;
        }

        #cg-bulk-delete-panel .cg-danger:hover:not(:disabled) {
            background: #b43b3b;
        }

        #cg-bulk-delete-panel .cg-wide {
            width: 100%;
            margin-bottom: 8px;
        }

        #cg-bulk-delete-panel .cg-scan-buttons .cg-button {
            flex: 1;
            min-width: 0;
            padding-left: 4px;
            padding-right: 4px;
        }

        #cg-bulk-delete-panel .cg-search,
        #cg-bulk-delete-panel .cg-sort {
            width: 100%;
            margin: 2px 0 8px;
            padding: 10px 11px;
            color: #eee;
            background: #252525;
            border: 1px solid #484848;
            border-radius: 7px;
            outline: none;
            font-family: inherit;
            font-size: 12px;
        }

        #cg-bulk-delete-panel .cg-search:focus,
        #cg-bulk-delete-panel .cg-sort:focus {
            border-color: #5599e8;
        }

        #cg-bulk-delete-panel .cg-sort {
            padding: 9px 10px;
            cursor: pointer;
        }

        #cg-bulk-delete-panel .cg-sort option {
            color: #eee;
            background: #252525;
        }

        #cg-bulk-delete-panel .cg-list {
            min-height: 80px;
            overflow-y: auto;
            border: 1px solid #363636;
            border-radius: 7px;
            background: #1e1e1e;
        }

        #cg-bulk-delete-panel .cg-item {
            display: flex;
            align-items: center;
            gap: 9px;
            padding: 9px 8px;
            border-bottom: 1px solid #303030;
            cursor: pointer;
        }

        #cg-bulk-delete-panel .cg-item:last-child { border-bottom: none; }
        #cg-bulk-delete-panel .cg-item:hover { background: #303943; }

        #cg-bulk-delete-panel .cg-item:has(input:checked) {
            background: rgba(55,115,180,.22);
            border-left: 3px solid #5599e8;
            padding-left: 5px;
        }

        /* Preserve the visible checkbox tick from v2.9.2 */
        #cg-bulk-delete-panel .cg-item input[type="checkbox"] {
            appearance: auto !important;
            -webkit-appearance: checkbox !important;
            accent-color: #5599e8 !important;
            color-scheme: light;
            flex-shrink: 0;
            width: 17px;
            height: 17px;
            min-width: 17px;
            min-height: 17px;
            margin: 0;
            cursor: pointer;
            opacity: 1 !important;
            visibility: visible !important;
        }

        #cg-bulk-delete-panel .cg-item-title {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            flex: 1;
            color: #ddd;
        }

        #cg-bulk-delete-panel .cg-empty {
            padding: 18px 8px;
            text-align: center;
            color: #888;
            font-size: 12px;
        }

        #cg-bulk-delete-panel .cg-actions {
            display: flex;
            gap: 8px;
            padding: 0 13px 12px;
        }

        #cg-bulk-delete-panel .cg-actions button:first-child { flex: 1; }

        #cg-bulk-delete-panel .cg-status {
            padding: 10px 14px;
            min-height: 42px;
            max-height: 110px;
            overflow-y: auto;
            white-space: pre-line;
            color: #aaa;
            background: #202020;
            border-top: 1px solid #333;
            font-size: 11px;
            line-height: 1.5;
        }

        #cg-bulk-delete-panel .cg-status.success { color: #8fd69b; }
        #cg-bulk-delete-panel .cg-status.warning { color: #e8c77b; }
        #cg-bulk-delete-panel .cg-status.error { color: #ff8585; }

        @media (max-width: 600px) {
            #cg-bulk-delete-panel .cg-columns {
                grid-template-columns: 1fr;
                overflow-y: auto;
            }

            #cg-bulk-delete-panel .cg-column { max-height: 220px; }

            #cg-bulk-delete-reopen {
                right: 14px;
                bottom: 14px;
            }
        }
    `;

    document.head.appendChild(css);
    document.body.appendChild(panel);
    document.body.appendChild(reopenButton);

    // --------------------------------------------------
    // SHOW / HIDE PANEL
    // --------------------------------------------------

    panel.style.display = 'none';
    reopenButton.style.display = 'flex';

    panel.querySelector('#cg-close').addEventListener('click', () => {
        panel.style.display = 'none';
        reopenButton.style.display = 'flex';
    });

    reopenButton.addEventListener('click', () => {
        panel.style.display = 'flex';
        reopenButton.style.display = 'none';
    });

    // --------------------------------------------------
    // HELPERS
    // --------------------------------------------------

    function setStatus(message, type = '') {
        const status = panel.querySelector('#cg-status');
        status.textContent = message;
        status.className = `cg-status ${type}`;
    }

    function getConversations() {
        const conversations = new Map();

        document.querySelectorAll('a[href^="/c/"]').forEach(link => {
            const title = link.innerText.trim();
            if (!title) return;

            const url = new URL(link.href, location.origin).pathname;

            if (!conversations.has(url)) {
                conversations.set(url, { url, title });
            }
        });

        return conversations;
    }

    function findSidebarScroller() {
        const firstLink = document.querySelector('a[href^="/c/"]');

        if (!firstLink) {
            throw new Error('No conversation links found. Open the sidebar and try again.');
        }

        let element = firstLink.parentElement;

        while (element && element !== document.body) {
            const style = getComputedStyle(element);

            if (
                ['auto', 'scroll', 'overlay'].includes(style.overflowY) &&
                element.scrollHeight > element.clientHeight + 30
            ) {
                return element;
            }

            element = element.parentElement;
        }

        const candidates = [...document.querySelectorAll('*')].filter(el => {
            const style = getComputedStyle(el);

            return (
                ['auto', 'scroll', 'overlay'].includes(style.overflowY) &&
                el.scrollHeight > el.clientHeight + 100 &&
                el.querySelector('a[href^="/c/"]')
            );
        });

        candidates.sort((a, b) =>
            (b.scrollHeight - b.clientHeight) -
            (a.scrollHeight - a.clientHeight)
        );

        if (candidates.length) return candidates[0];

        throw new Error('Could not identify the conversation sidebar scroll area.');
    }

    // --------------------------------------------------
    // SHOW MORE PAGINATION HELPERS - NEW IN V2.9.4
    // --------------------------------------------------

    function findShowMoreButton(scroller) {
        if (!scroller) return null;

        const scrollerRect = scroller.getBoundingClientRect();

        // Search the scroll area and its nearby sidebar ancestors.
        const scopes = [scroller];
        let ancestor = scroller.parentElement;

        for (let i = 0; i < 4 && ancestor; i++) {
            scopes.push(ancestor);
            ancestor = ancestor.parentElement;
        }

        const candidates = new Set();

        for (const scope of scopes) {
            scope.querySelectorAll('button, [role="button"]').forEach(element => {
                candidates.add(element);
            });
        }

        const matches = [...candidates].filter(element => {
            if (!element.isConnected) return false;
            if (element.disabled || element.getAttribute('aria-disabled') === 'true') {
                return false;
            }

            const text = (element.innerText || element.textContent || '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();

            if (text !== 'show more') return false;

            const rect = element.getBoundingClientRect();

            if (!rect.width || !rect.height) return false;

            // It must be visually associated with the conversation sidebar.
            const horizontalOverlap =
                rect.right > scrollerRect.left - 30 &&
                rect.left < scrollerRect.right + 30;

            if (!horizontalOverlap) return false;

            // Ignore unrelated Show more controls elsewhere on the page.
            const verticallyNearSidebar =
                rect.bottom >= scrollerRect.top - 60 &&
                rect.top <= scrollerRect.bottom + 220;

            return verticallyNearSidebar;
        });

        if (!matches.length) return null;

        // Prefer the candidate closest to the bottom of the sidebar.
        matches.sort((a, b) => {
            const rectA = a.getBoundingClientRect();
            const rectB = b.getBoundingClientRect();

            const distanceA = Math.abs(rectA.top - scrollerRect.bottom);
            const distanceB = Math.abs(rectB.top - scrollerRect.bottom);

            return distanceA - distanceB;
        });

        return matches[0];
    }

    function collectSidebarConversations(scroller, discovered) {
        let added = 0;

        scroller.querySelectorAll('a[href^="/c/"]').forEach(link => {
            const title = link.innerText.trim();
            if (!title) return;

            const url = new URL(link.href, location.origin).pathname;

            if (!discovered.has(url)) {
                added++;
            }

            discovered.set(url, { url, title });
            historyDiscovered.add(url);
        });

        return added;
    }

    async function waitForPaginationProgress(
        scroller,
        discovered,
        oldCount,
        oldHeight,
        oldButton,
        timeout = 12000
    ) {
        const started = Date.now();

        while (Date.now() - started < timeout) {
            collectSidebarConversations(scroller, discovered);

            const newButton = findShowMoreButton(scroller);

            const countChanged = discovered.size > oldCount;
            const heightChanged = scroller.scrollHeight > oldHeight;
            const buttonChanged = oldButton && newButton !== oldButton;

            if (countChanged || heightChanged || buttonChanged) {
                // Allow the newly loaded batch to finish rendering.
                await sleep(700);
                collectSidebarConversations(scroller, discovered);
                return true;
            }

            await sleep(300);
        }

        return false;
    }

    async function clickShowMore(scroller, discovered) {
        const button = findShowMoreButton(scroller);

        if (!button) return false;

        const oldCount = discovered.size;
        const oldHeight = scroller.scrollHeight;

        setStatus(
            `Loading another conversation batch...\nCurrently found: ${oldCount}`,
            'warning'
        );

        button.click();

        const progressed = await waitForPaginationProgress(
            scroller,
            discovered,
            oldCount,
            oldHeight,
            button,
            12000
        );

        if (!progressed) {
            throw new Error(
                'The Show more button was clicked, but no new conversations appeared. ' +
                'The scan has stopped safely rather than assuming the history is complete.'
            );
        }

        return true;
    }

    // --------------------------------------------------
    // LOCATE CONVERSATION
    // --------------------------------------------------

    async function locateConversation(url, title) {
        let link = findExactLink(url, title);

        if (link) return { link, restore: null };

        if (!historyDiscovered.has(url)) {
            throw new Error(
                'Conversation is no longer rendered in the sidebar. ' +
                'Run Full history scan if you want to locate it.'
            );
        }

        const scroller = findSidebarScroller();
        const originalPosition = scroller.scrollTop;
        const originalBehavior = scroller.style.scrollBehavior;

        function restore() {
            scroller.scrollTop = originalPosition;
            scroller.style.scrollBehavior = originalBehavior;
        }

        scroller.style.scrollBehavior = 'auto';
        scroller.scrollTop = 0;

        await sleep(500);

        const discovered = new Map();

        try {
            for (let i = 0; i < 500; i++) {
                link = findExactLink(url, title);

                if (link) return { link, restore };

                collectSidebarConversations(scroller, discovered);

                const maxScroll = scroller.scrollHeight - scroller.clientHeight;

                const next = Math.min(
                    scroller.scrollTop + Math.max(250, scroller.clientHeight * 0.7),
                    maxScroll
                );

                if (next > scroller.scrollTop + 1) {
                    scroller.scrollTop = next;
                    await sleep(500);
                    continue;
                }

                // We reached the bottom of the currently loaded batch.
                await sleep(500);

                link = findExactLink(url, title);
                if (link) return { link, restore };

                // If Show more exists, load the next batch and keep searching.
                const moreButton = findShowMoreButton(scroller);

                if (moreButton) {
                    const oldCount = discovered.size;
                    const oldHeight = scroller.scrollHeight;

                    moreButton.click();

                    const progressed = await waitForPaginationProgress(
                        scroller,
                        discovered,
                        oldCount,
                        oldHeight,
                        moreButton,
                        12000
                    );

                    if (!progressed) {
                        throw new Error(
                            'Could not load the next conversation batch while locating: ' + title
                        );
                    }

                    // New batch loaded. Search it before continuing.
                    link = findExactLink(url, title);
                    if (link) return { link, restore };

                    // Move to the bottom of the newly loaded batch.
                    scroller.scrollTop = scroller.scrollHeight;
                    await sleep(500);
                    continue;
                }

                throw new Error(
                    `Conversation not found in loaded sidebar history: ${title}`
                );
            }

            throw new Error(`Could not locate conversation: ${title}`);
        } catch (error) {
            restore();
            throw error;
        }
    }

    function findExactLink(url, title) {
        return [...document.querySelectorAll('a[href^="/c/"]')].find(link => {
            const linkURL = new URL(link.href, location.origin).pathname;
            return linkURL === url && link.innerText.trim() === title;
        });
    }

    function findConversationRow(link) {
        let element = link;

        for (let i = 0; i < 4 && element; i++) {
            element = element.parentElement;
        }

        if (!element) {
            throw new Error('Could not identify the conversation row.');
        }

        const buttons = [...element.querySelectorAll('button')].filter(button =>
            button.getAttribute('aria-label') === 'Chat actions'
        );

        if (buttons.length !== 1) {
            throw new Error(
                `Could not safely identify the chat actions button (found ${buttons.length}).`
            );
        }

        return { row: element, actionsButton: buttons[0] };
    }

    // --------------------------------------------------
    // OPEN CHAT ACTIONS MENU - VERSION 2.9.1 FIX
    // --------------------------------------------------

    function dispatchPointer(target, type, x, y) {
        const event = new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            clientX: x,
            clientY: y,
            button: 0,
            buttons: type === 'pointerdown' ? 1 : 0,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true
        });

        target.dispatchEvent(event);
    }

    function dispatchMouse(target, type, x, y) {
        const event = new MouseEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window,
            clientX: x,
            clientY: y,
            button: 0,
            buttons: type === 'mousedown' ? 1 : 0
        });

        target.dispatchEvent(event);
    }

    function openChatActionsMenu(actionsButton) {
        if (!actionsButton || !actionsButton.isConnected) {
            throw new Error('MENU OPEN FAILED: Chat actions button is no longer available.');
        }

        const rect = actionsButton.getBoundingClientRect();

        if (!rect.width || !rect.height) {
            throw new Error('MENU OPEN FAILED: Chat actions button is not visible.');
        }

        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;

        try {
            actionsButton.focus({ preventScroll: true });
        } catch (_) {
            actionsButton.focus();
        }

        dispatchPointer(actionsButton, 'pointerdown', x, y);
        dispatchMouse(actionsButton, 'mousedown', x, y);
        dispatchPointer(actionsButton, 'pointerup', x, y);
        dispatchMouse(actionsButton, 'mouseup', x, y);
        dispatchMouse(actionsButton, 'click', x, y);
    }

    function getOpenMenuForButton(actionsButton) {
        const openMenus = [
            ...document.querySelectorAll('[role="menu"][data-state="open"]')
        ];

        if (actionsButton.id) {
            const exact = openMenus.filter(menu =>
                menu.getAttribute('aria-labelledby') === actionsButton.id
            );

            if (exact.length === 1) return exact[0];
        }

        if (openMenus.length === 1) return openMenus[0];

        return null;
    }

    function getDeleteMenuItem(actionsButton) {
        const menu = getOpenMenuForButton(actionsButton);
        if (!menu) return null;

        const deleteItems = [
            ...menu.querySelectorAll('[role="menuitem"]')
        ].filter(item =>
            item.innerText.trim() === 'Delete'
        );

        return deleteItems.length === 1 ? deleteItems[0] : null;
    }

    function menuDiagnostics(actionsButton) {
        const openMenus = [
            ...document.querySelectorAll('[role="menu"][data-state="open"]')
        ];

        const menuInfo = openMenus.map(menu => {
            const items = [...menu.querySelectorAll('[role="menuitem"]')]
                .map(item => item.innerText.trim())
                .filter(Boolean);

            return `Menu labelled by "${menu.getAttribute('aria-labelledby') || '(none)'}": ${items.join(', ')}`;
        });

        return [
            `Button ID: ${actionsButton?.id || '(none)'}`,
            `aria-expanded: ${actionsButton?.getAttribute('aria-expanded') || '(none)'}`,
            `data-state: ${actionsButton?.getAttribute('data-state') || '(none)'}`,
            `Open menus found: ${openMenus.length}`,
            ...menuInfo
        ].join('\n');
    }

    async function waitForMenu(actionsButton, timeout = 5000) {
        const started = Date.now();

        while (Date.now() - started < timeout) {
            if (!actionsButton.isConnected) {
                throw new Error(
                    'MENU OPEN FAILED: Chat actions button disappeared while waiting.'
                );
            }

            const menu = getOpenMenuForButton(actionsButton);

            if (menu) {
                const deleteItem = getDeleteMenuItem(actionsButton);

                if (deleteItem) return deleteItem;

                throw new Error(
                    'MENU OPENED, BUT DELETE OPTION WAS NOT FOUND.\n' +
                    menuDiagnostics(actionsButton)
                );
            }

            await sleep(100);
        }

        throw new Error(
            'MENU OPEN FAILED: ChatGPT did not open the three-dot menu.\n' +
            menuDiagnostics(actionsButton)
        );
    }

    async function waitForElement(getter, description, timeout = 5000) {
        const started = Date.now();

        while (Date.now() - started < timeout) {
            const result = getter();
            if (result) return result;
            await sleep(100);
        }

        throw new Error(`Timed out waiting for ${description}.`);
    }

    function getConfirmationButton(title) {
        const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(dialog => {
            const text = dialog.innerText;

            return text.includes('Delete chat?') && text.includes(title);
        });

        if (dialogs.length !== 1) return null;

        const buttons = [...dialogs[0].querySelectorAll('button')].filter(button =>
            button.innerText.trim() === 'Delete chat'
        );

        return buttons.length === 1 ? buttons[0] : null;
    }

    function conversationStillExists(url) {
        return [...document.querySelectorAll('a[href^="/c/"]')].some(link =>
            new URL(link.href, location.origin).pathname === url
        );
    }

    async function waitForDeletion(url, timeout = 15000) {
        const started = Date.now();

        while (Date.now() - started < timeout) {
            if (!conversationStillExists(url)) return true;
            await sleep(250);
        }

        return !conversationStillExists(url);
    }

    // --------------------------------------------------
    // SORTING
    // --------------------------------------------------

    function getSortedConversations(conversations) {
        const sorted = [...conversations];

        switch (sortOrder) {
            case 'oldest':
                sorted.reverse();
                break;

            case 'az':
                sorted.sort((a, b) =>
                    a.title.localeCompare(b.title, undefined, {
                        sensitivity: 'base',
                        numeric: true
                    })
                );
                break;

            case 'za':
                sorted.sort((a, b) =>
                    b.title.localeCompare(a.title, undefined, {
                        sensitivity: 'base',
                        numeric: true
                    })
                );
                break;
        }

        return sorted;
    }

    // --------------------------------------------------
    // RENDER
    // --------------------------------------------------

    function render() {
        const list = panel.querySelector('#cg-list');
        const selectedList = panel.querySelector('#cg-selected');

        const conversations = getSortedConversations(
            [...conversationCache.values()]
        );

        const searchTerm = panel.querySelector('#cg-search').value
            .trim()
            .toLocaleLowerCase();

        const filteredConversations = conversations.filter(chat =>
            chat.title.toLocaleLowerCase().includes(searchTerm)
        );

        panel.querySelector('#cg-total').textContent = searchTerm
            ? `${filteredConversations.length} of ${conversations.length}`
            : `${conversations.length} found`;

        panel.querySelector('#cg-count').textContent = selected.size;
        panel.querySelector('#cg-selected-total').textContent =
            `${selected.size} selected`;

        list.innerHTML = '';
        selectedList.innerHTML = '';

        if (!filteredConversations.length) {
            list.innerHTML = searchTerm
                ? '<div class="cg-empty">No matching conversations found.</div>'
                : '<div class="cg-empty">No conversations found. Run a scan.</div>';
        }

        filteredConversations.forEach(chat => {
            const item = document.createElement('label');
            item.className = 'cg-item';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = selected.has(chat.url);
            checkbox.dataset.url = chat.url;

            const title = document.createElement('span');
            title.className = 'cg-item-title';
            title.textContent = chat.title;
            title.title = chat.title;

            item.append(checkbox, title);
            list.appendChild(item);
        });

        if (!selected.size) {
            selectedList.innerHTML =
                '<div class="cg-empty">Your selection is empty.</div>';
        }

        selected.forEach((title, url) => {
            const item = document.createElement('div');
            item.className = 'cg-item';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = true;
            checkbox.dataset.selectedUrl = url;

            const name = document.createElement('span');
            name.className = 'cg-item-title';
            name.textContent = title;
            name.title = title;

            item.append(checkbox, name);
            selectedList.appendChild(item);
        });

        panel.querySelector('#cg-delete').disabled =
            running || scanning || selected.size === 0;

        panel.querySelector('#cg-select').disabled = running || scanning;
        panel.querySelector('#cg-clear').disabled = running || scanning;
        panel.querySelector('#cg-scan').disabled = running || scanning;
        panel.querySelector('#cg-full-scan').disabled = running || scanning;
        panel.querySelector('#cg-sort').disabled = running || scanning;
    }

    // --------------------------------------------------
    // FAST SCAN
    // --------------------------------------------------

    async function fastScan() {
        if (running || scanning) return;

        scanning = true;
        render();

        try {
            const found = getConversations();
            conversationCache = found;
            render();

            setStatus(
                `Fast scan completed.\nFound ${found.size} currently loaded conversations.`,
                'success'
            );
        } catch (error) {
            setStatus(`Fast scan failed:\n${error.message}`, 'error');
        } finally {
            scanning = false;
            render();
        }
    }

    // --------------------------------------------------
    // FULL HISTORY SCAN - PAGINATION AWARE
    // --------------------------------------------------

    async function fullHistoryScan() {
        if (running || scanning) return;

        scanning = true;
        render();

        let scroller;
        let originalPosition = 0;
        let originalBehavior = '';

        const discovered = new Map(conversationCache);

        try {
            setStatus('Locating conversation sidebar...', 'warning');

            scroller = findSidebarScroller();

            originalPosition = scroller.scrollTop;
            originalBehavior = scroller.style.scrollBehavior;
            scroller.style.scrollBehavior = 'auto';

            collectSidebarConversations(scroller, discovered);

            let batchClicks = 0;
            let scrollIterations = 0;
            let completed = false;

            setStatus(
                `Starting full history scan...\nFound ${discovered.size} conversations.`,
                'warning'
            );

            while (scrollIterations < 10000 && batchClicks < 500) {
                scrollIterations++;

                // Collect the currently rendered conversations.
                collectSidebarConversations(scroller, discovered);

                // Scroll down through the currently loaded batch.
                const maxScroll = Math.max(
                    0,
                    scroller.scrollHeight - scroller.clientHeight
                );

                const next = Math.min(
                    scroller.scrollTop + Math.max(250, scroller.clientHeight * 0.7),
                    maxScroll
                );

                if (next > scroller.scrollTop + 1) {
                    scroller.scrollTop = next;
                    await sleep(500);
                    collectSidebarConversations(scroller, discovered);
                    continue;
                }

                // At the bottom of the currently loaded batch.
                scroller.scrollTop = scroller.scrollHeight;
                await sleep(600);
                collectSidebarConversations(scroller, discovered);

                const showMore = findShowMoreButton(scroller);

                if (showMore) {
                    batchClicks++;

                    const loaded = await clickShowMore(scroller, discovered);

                    if (!loaded) {
                        throw new Error(
                            'Show more was detected but the next batch could not be loaded.'
                        );
                    }

                    // Start scanning the newly loaded batch.
                    scroller.scrollTop = scroller.scrollHeight;
                    await sleep(500);

                    setStatus(
                        `Scanning conversation history...\n` +
                        `Batches loaded: ${batchClicks}\n` +
                        `Conversations found: ${discovered.size}`,
                        'warning'
                    );

                    continue;
                }

                // No Show more button. Wait for delayed rendering before deciding.
                const oldCount = discovered.size;
                const oldHeight = scroller.scrollHeight;

                await sleep(1200);
                collectSidebarConversations(scroller, discovered);

                const buttonAfterWait = findShowMoreButton(scroller);

                if (buttonAfterWait) {
                    continue;
                }

                if (
                    discovered.size === oldCount &&
                    scroller.scrollHeight === oldHeight
                ) {
                    completed = true;
                    break;
                }
            }

            conversationCache = discovered;
            render();

            if (completed) {
                setStatus(
                    `Full history scan completed.\n` +
                    `Batches loaded: ${batchClicks}\n` +
                    `Total conversations found: ${discovered.size}`,
                    'success'
                );
            } else if (batchClicks >= 500) {
                setStatus(
                    `Safety limit reached.\n` +
                    `Batches loaded: ${batchClicks}\n` +
                    `Conversations found: ${discovered.size}\n` +
                    `Run another full history scan to continue.`,
                    'warning'
                );
            } else {
                setStatus(
                    `Scan limit reached.\n` +
                    `Conversations found: ${discovered.size}\n` +
                    `The scan did not confirm that the entire history was loaded.`,
                    'warning'
                );
            }
        } catch (error) {
            conversationCache = discovered;
            render();

            setStatus(
                `Full history scan stopped safely.\n` +
                `Conversations found so far: ${discovered.size}\n\n` +
                error.message,
                'error'
            );
        } finally {
            if (scroller) {
                scroller.scrollTop = originalPosition;
                scroller.style.scrollBehavior = originalBehavior;
            }

            scanning = false;
            render();
        }
    }

    // --------------------------------------------------
    // DELETE ONE CONVERSATION
    // --------------------------------------------------

    async function deleteConversation(title, url) {
        let restoreSidebar = null;

        try {
            const located = await locateConversation(url, title);
            restoreSidebar = located.restore;

            const link = located.link;

            if (
                !link ||
                new URL(link.href, location.origin).pathname !== url ||
                link.innerText.trim() !== title
            ) {
                throw new Error('Conversation identity verification failed.');
            }

            const { actionsButton } = findConversationRow(link);

            openChatActionsMenu(actionsButton);

            const deleteItem = await waitForMenu(actionsButton);

            deleteItem.click();

            const confirmButton = await waitForElement(
                () => getConfirmationButton(title),
                'the Delete chat confirmation button'
            );

            confirmButton.click();

            const deleted = await waitForDeletion(url, 15000);

            if (!deleted) {
                throw new Error(
                    'Confirmation was clicked, but the conversation remained in the sidebar after 15 seconds.'
                );
            }

            conversationCache.delete(url);
            selected.delete(url);

            return true;
        } finally {
            if (restoreSidebar) restoreSidebar();
        }
    }

    // --------------------------------------------------
    // BULK DELETION
    // --------------------------------------------------

    async function runDeletion() {
        if (running || scanning || selected.size === 0) return;

        const confirmed = window.confirm(
            `You are about to delete ${selected.size} conversations.\n\n` +
            'This action cannot be undone.\n\nContinue?'
        );

        if (!confirmed) return;

        running = true;
        stopped = false;

        render();

        let successful = 0;
        let failed = 0;
        const failures = [];

        const queue = [...selected.entries()];

        try {
            for (let i = 0; i < queue.length; i++) {
                if (stopped) break;

                const [url, title] = queue[i];

                setStatus(
                    `Deleting ${i + 1} of ${queue.length}...\n${title}`,
                    'warning'
                );

                try {
                    await deleteConversation(title, url);
                    successful++;

                    render();

                    setStatus(
                        `Deleted ${successful} of ${queue.length}.\n${title}`,
                        'success'
                    );
                } catch (error) {
                    failed++;

                    const reason = error?.message || String(error);
                    failures.push(`${title}: ${reason}`);

                    console.error('[ChatGPT Bulk Delete v2.9.4]', title, error);

                    setStatus(
                        `Could not delete:\n${title}\n${reason}`,
                        'error'
                    );
                }

                if (stopped) break;

                if (successful > 0 && successful % 5 === 0) {
                    setStatus(
                        `Deleted ${successful} conversations.\nTaking a 15-second safety pause...`,
                        'warning'
                    );

                    for (let j = 0; j < 15; j++) {
                        if (stopped) break;
                        await sleep(1000);
                    }
                } else {
                    await sleep(3000);
                }
            }
        } finally {
            running = false;
            render();

            const remaining = selected.size;

            let summary =
                `${stopped ? 'Deletion stopped.' : 'Deletion process completed.'}\n` +
                `Successfully deleted: ${successful}\n` +
                `Failed: ${failed}\n` +
                `Remaining selected: ${remaining}`;

            if (failures.length) {
                summary += '\n\nFailure details:\n' +
                    failures.map((failure, index) =>
                        `${index + 1}. ${failure}`
                    ).join('\n');
            }

            setStatus(
                summary,
                stopped ? 'warning' : failed ? 'warning' : 'success'
            );
        }
    }

    // --------------------------------------------------
    // EVENTS
    // --------------------------------------------------

    panel.querySelector('#cg-scan').addEventListener('click', fastScan);
    panel.querySelector('#cg-full-scan').addEventListener('click', fullHistoryScan);

    panel.querySelector('#cg-search').addEventListener('input', render);

    panel.querySelector('#cg-sort').addEventListener('change', event => {
        sortOrder = event.target.value;
        render();
    });

    panel.querySelector('#cg-select').addEventListener('click', () => {
        if (running || scanning) return;

        conversationCache.forEach(chat => {
            selected.set(chat.url, chat.title);
        });

        render();
        setStatus(
            `Selected all ${conversationCache.size} scanned conversations.`,
            'success'
        );
    });

    panel.querySelector('#cg-clear').addEventListener('click', () => {
        if (running || scanning) return;

        selected.clear();
        render();
        setStatus('Selection cleared.');
    });

    panel.querySelector('#cg-list').addEventListener('change', event => {
        if (running || scanning) return;

        const checkbox = event.target.closest('input[type="checkbox"]');
        if (!checkbox) return;

        const url = checkbox.dataset.url;
        const chat = conversationCache.get(url);
        if (!chat) return;

        if (checkbox.checked) {
            selected.set(url, chat.title);
        } else {
            selected.delete(url);
        }

        render();
    });

    panel.querySelector('#cg-selected').addEventListener('change', event => {
        if (running || scanning) return;

        const checkbox = event.target.closest('input[type="checkbox"]');
        if (!checkbox) return;

        selected.delete(checkbox.dataset.selectedUrl);
        render();
    });

    panel.querySelector('#cg-delete').addEventListener('click', runDeletion);

    panel.querySelector('#cg-stop').addEventListener('click', () => {
        if (!running) {
            setStatus('No deletion process is currently running.');
            return;
        }

        stopped = true;

        setStatus(
            'STOP requested. The current deletion operation will finish before stopping.',
            'warning'
        );
    });

    // --------------------------------------------------
    // INITIAL STATE
    // --------------------------------------------------

    getConversations().forEach(chat => {
        conversationCache.set(chat.url, chat);
    });

    render();

})();
