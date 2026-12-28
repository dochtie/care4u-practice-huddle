PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS people(
 id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 role TEXT CHECK(role IN ('manager','staff')), secret TEXT, activation TEXT,
 expires INTEGER, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS sessions(
 token TEXT PRIMARY KEY, person INTEGER REFERENCES people, expiry INTEGER);
CREATE TABLE IF NOT EXISTS attempts(
 id INTEGER PRIMARY KEY, person INTEGER REFERENCES people, scenario INTEGER,
 answer INTEGER, confidence INTEGER, day TEXT, first INTEGER, barrier INTEGER,
 reflection TEXT, request TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS practice ON attempts(person,scenario,day);
CREATE TABLE IF NOT EXISTS tasks(
 id INTEGER PRIMARY KEY, person INTEGER REFERENCES people, scenario INTEGER,
 start TEXT, due TEXT, author INTEGER REFERENCES people, completed TEXT,
 UNIQUE(person,scenario,start,due));
CREATE TABLE IF NOT EXISTS resources(
 id INTEGER PRIMARY KEY, cat INTEGER, title TEXT, version TEXT, content TEXT,
 url TEXT, review TEXT, author INTEGER REFERENCES people, published TEXT, live INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS rooms(
 code TEXT PRIMARY KEY, scenario INTEGER, day TEXT, host INTEGER REFERENCES people,
 phase TEXT, sequence TEXT, a INTEGER DEFAULT 0,b INTEGER DEFAULT 0,c INTEGER DEFAULT 0,
 notes TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS attendees(
 room TEXT REFERENCES rooms, person INTEGER REFERENCES people,
 voted INTEGER DEFAULT 0, PRIMARY KEY(room,person));
CREATE TABLE IF NOT EXISTS actions(
 id INTEGER PRIMARY KEY, subject INTEGER REFERENCES people, owner INTEGER REFERENCES people,
 room TEXT REFERENCES rooms, topic TEXT, day TEXT, due TEXT, closed TEXT, outcome TEXT);
