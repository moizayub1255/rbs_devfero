const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// POST /api/call/token — issues a short-lived JaaS JWT so the caller/callee
// are recognized as authenticated moderators (skips the "waiting for
// moderator" screen entirely).
router.post('/token', (req, res) => {
  const { room } = req.body;
  if (!room) return res.status(400).json({ message: 'room is required' });

  const appId = process.env.JAAS_APP_ID;
  const apiKeyId = process.env.JAAS_API_KEY_ID;
  const privateKey = (process.env.JAAS_PRIVATE_KEY || '').replace(/\\n/g, '\n');

  if (!appId || !apiKeyId || !privateKey) {
    return res.status(500).json({ message: '8x8 JaaS is not configured on the server yet — check JAAS_* env vars' });
  }

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    aud: 'jitsi',
    iss: 'chat',
    sub: appId,
    room,
    exp: now + 60 * 60 * 2, // token valid for 2 hours
    nbf: now - 5,
    context: {
      user: {
        id: req.user.id,
        name: req.user.full_name,
        email: req.user.email,
        moderator: true, // everyone in this internal tool may moderate their own calls
      },
      features: {
        livestreaming: false,
        recording: false,
        transcription: false,
        'outbound-call': false,
      },
    },
  };

  const token = jwt.sign(payload, privateKey, {
    algorithm: 'RS256',
    header: { kid: apiKeyId },
  });

  res.json({ token, appId });
});

module.exports = router;