# ictl product specification

**ictl** ("I'll check that later") is a calm read-it-later app. It combines Instapaper's distraction-free reading and highlights with Pinboard's scannable archive and personal notes.

This document describes the v1 product. Engineering tasks are tracked in GitHub Issues.

## 1. Product vision

ictl is a place to save articles, read them well, and keep what mattered.

- Saving a link takes one step.
- Reading happens in a calm, well-typeset view, with the original article one click away.
- Highlights and a short personal note turn a finished article into something you can find later.
- The Archive is a scannable record: titles, notes, and highlights are visible without opening each item.

v1 stays small: three screens and one core experience.

## 2. Core experience (v1)

### Save in one step

Paste a link and save. ictl fetches the page and keeps a clean, readable copy with the title, author, source, and an estimated reading time.

The app estimates reading time from the article itself.

If a page cannot be turned into a readable copy, the link is still saved. The reader makes that clear and keeps the original article one click away.

### Read in the app

Open a saved article in a calm reading view: comfortable width, clear type, and enough space to read without distraction. The view works on desktop and mobile. The original article is always one click away.

### Highlight while reading

Select a passage to save a highlight. A highlight can include a short optional note.

Highlights stay visible in the article and are collected with that article, next to its notes. A saved highlight can be revisited, annotated, or removed.

### Archive, notes, and search

When an article is finished, it moves to the Archive. It can be moved back to the Queue if needed.

Any article can have a personal summary or note. The Archive shows those notes and the article's highlights inline, so past reading is easy to scan. Search covers titles, notes, and highlights.

## 3. Screens

v1 has three screens.

### Queue

The unread reading list, with a quick-add field at the top.

- Paste a link to save a new article.
- Each unread article shows its title, source, estimated reading time, and saved date.
- Opening an article goes to the Reader.
- If the Queue is empty, a short prompt invites the first save.

### Reader

The place to read, highlight, and take notes.

- The article is shown in a calm, well-typeset reading view.
- Passages can be highlighted, with optional short notes.
- A personal note or summary can be written on the article.
- Highlights for the article are listed together.
- The article can be archived, moved back to unread, or deleted.
- The original article is one click away.
- If a readable copy could not be made, the Reader says so and still offers the original link.

### Archive

A Pinboard-style library of finished articles.

- Each entry shows the title, source, date, personal note, and highlights inline.
- Search covers titles, notes, and highlights.
- Opening a title goes to the Reader. Notes can still be edited from the Archive.

## 4. Scope

### In v1

- One-step saving with a clean readable copy
- In-app reading
- Highlights with optional notes
- Archive with personal notes and search

### Cut from the current app

These current behaviors do not belong in the v1 product:

- Manual content types, such as article or video
- Manual reading-time estimates
- A multi-step add form
- Filters by type or duration

### Later

These are out of scope for v1 and can come later:

- Tags
- Social or sharing features
- Browser extensions and mobile apps
- Complex folder hierarchies
