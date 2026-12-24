# 0008 Security rules sent to the browser

25 December 2026

Before the event's security scan, the online app sent no instructions to the browser beyond HTTPS. These
were added:

- **Only the app's own scripts run.** Each page view gets a new random code, and a script without it is
  refused. A test puts a script into the page and shows that it does not run.
- **No other site can show Clawback in a frame**, read its server answers or learn the page address a
  visitor came from. Camera, location, microphone and payment access are switched off.
- **Pages are now made for each view, not once at build time**, because a stored page cannot carry a new
  code. This is a little slower.

Checked and left as it was: no known weakness in any installed package, uploads are checked by content and
size, and errors show no internal detail.

**Not covered yet:** there is no limit on how often someone can call the server. Nothing there is private or
costs money while live reading is off. Live reading needs accounts and a daily limit first.
