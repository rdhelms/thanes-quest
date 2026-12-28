-- Optional accounts (worker/account.ts). Times are milliseconds since 1970.
-- Nothing here holds a code or a session as it was given out: only what it hashes to.

CREATE TABLE users (
    id TEXT PRIMARY KEY,
    -- Trimmed and in small letters.
    email TEXT NOT NULL UNIQUE,
    made INTEGER NOT NULL,
    -- The last day they were heard from: brought up to date once a day at most.
    seen INTEGER NOT NULL,
    -- When they asked to be told of new things in the game; NULL if they have not, or have stopped.
    news INTEGER
);

-- A sign-in under way. `id` is what the asking page was given, hashed: a code is no use to any other page.
CREATE TABLE codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    ends INTEGER NOT NULL,
    tries INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    made INTEGER NOT NULL,
    seen INTEGER NOT NULL,
    ends INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user);

-- The latest of each saved game. `rev` goes up by one each time it is saved.
CREATE TABLE saves (
    user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    slot TEXT NOT NULL,
    rev INTEGER NOT NULL,
    -- What the game calls itself: the place and the renown.
    label TEXT NOT NULL,
    -- When it was saved, by the clock of the device that saved it.
    at INTEGER NOT NULL,
    body TEXT NOT NULL,
    PRIMARY KEY (user, slot)
);

-- Some of what those were before: one a day, and any that was written over by choice.
CREATE TABLE save_versions (
    user TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    slot TEXT NOT NULL,
    rev INTEGER NOT NULL,
    label TEXT NOT NULL,
    at INTEGER NOT NULL,
    body TEXT NOT NULL,
    kept INTEGER NOT NULL,
    PRIMARY KEY (user, slot, rev)
);

-- How many times something has been done, until `ends`.
CREATE TABLE limits (
    key TEXT PRIMARY KEY,
    n INTEGER NOT NULL,
    ends INTEGER NOT NULL
);
