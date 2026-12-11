# ChatGPT Bulk Delete

A userscript for managing and deleting ChatGPT conversations in bulk.

ChatGPT Bulk Delete provides a searchable conversation manager with support for scanning conversation history, selecting multiple conversations, and safely deleting them.

## Features

- **Conversation scanning:** Scan currently loaded conversations or perform a full-history scan.
- **Pagination support:** Automatically interact with ChatGPT's **Show more** button to load older conversations.
- **Search:** Find conversations by title.
- **Sorting:** Sort conversations by newest, oldest, A–Z, or Z–A.
- **Bulk selection:** Select all, clear selections, or choose individual conversations.
- **Sequential deletion:** Delete selected conversations one at a time, with confirmation and verification checks.
- **Deletion safeguards:** Includes delays, periodic pauses, title and URL checks, and a stop mechanism.
- **Diagnostics:** Includes menu detection diagnostics to help troubleshoot interface changes.
- **Convenient interface:** Includes a two-column management panel and a floating button to reopen it.

## Installation

### Requirements

- A Chromium-based or Firefox browser.
- [Violentmonkey](https://violentmonkey.github.io/) or [Tampermonkey](https://www.tampermonkey.net/).

### Install

1. Install Violentmonkey or Tampermonkey in your browser.
2. Open the [userscript source](https://raw.githubusercontent.com/PenguinSoupX/chatgpt-bulk-delete/master/chatgpt-bulk-delete.user.js).
3. Your userscript manager should detect the script.
4. Choose **Install**.
5. Open or refresh [ChatGPT](https://chatgpt.com/).

## Usage

1. Open ChatGPT.
2. Open the ChatGPT Bulk Delete interface.
3. Scan the currently loaded conversations or start a full-history scan.
4. Search, sort, and select the conversations you want to delete.
5. Review your selection carefully.
6. Start the deletion process and confirm when prompted.

The script processes deletions sequentially rather than attempting to delete every conversation simultaneously.

## Safety

**Deletion is permanent.** Deleted conversations may not be recoverable.

Before starting a bulk deletion:

- Review the selected conversations carefully.
- Make sure the correct conversations are selected.
- Avoid refreshing or navigating away while deletion is running.
- Use the stop mechanism if you need to interrupt the process.

The script includes safeguards, but ChatGPT's interface and behaviour can change. Always verify the results.

## Compatibility

This userscript interacts with ChatGPT's web interface. Changes to ChatGPT's HTML structure, menus, buttons, or conversation-loading behaviour may require updates to the script.

If something stops working, please report the issue in the repository.

## Repository

[PenguinSoupX/chatgpt-bulk-delete](https://github.com/PenguinSoupX/chatgpt-bulk-delete)

## Disclaimer

This is an independent community project and is not affiliated with, endorsed by, or maintained by OpenAI.

Use at your own discretion.
