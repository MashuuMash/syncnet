SYNCNET UI PROTOTYPE
--------------------

This folder contains the UI prototype for the SyncNet project.

The UI is currently built using:
- HTML
- CSS
- Vanilla JavaScript
- Mock data

Purpose of this prototype:
- Test the UI layout
- Verify interface flow
- Demonstrate system features
- Capture screenshots for the report
- Prepare the UI structure before converting to ReactJS


--------------------------------------------------
FOLDER STRUCTURE
--------------------------------------------------

UI/

AUTH
login.html
register.html
auth.js

MAIN APP
app.html

CHAT
chat.html
chat.js

FRIENDS
friends.html
friends.js

GROUPS
groups.html
groups.js

CALL SYSTEM
call.html
call.js
videocall.html
videocall.js
groupcall.html
groupcall.js
videogroupcall.html
videogroupcall.js

MEDIA
media.js

PRESENCE SYSTEM
presence.js

SYSTEM DASHBOARD
system.html
system.js

STYLES
styles.css


--------------------------------------------------
NOTES
--------------------------------------------------

1. This is a UI prototype only.

All data currently uses mock JavaScript objects.
The UI is not connected to the backend yet.


--------------------------------------------------

2. After finishing the UI prototype,
all interfaces will be migrated to:

ReactJS

Example mapping:

login.html      -> LoginPage.jsx
chat.html       -> ChatPage.jsx
friends.html    -> FriendsPage.jsx
groups.html     -> GroupsPage.jsx

(check the sheet for more information)
--------------------------------------------------

3. The file styles.css currently contains
some duplicated or overlapping CSS rules.

These are intentionally not refactored now because:
- modifying them may break the current UI layout
- the layout is already stable for demonstration

The CSS will be refactored later
when the UI is migrated into React components.


--------------------------------------------------
CURRENT STATUS
--------------------------------------------------

UI Prototype: COMPLETE

Next steps:
- Convert UI to ReactJS
- Connect Backend APIs
- Integrate Socket.io for chat
- Implement WebRTC for calls