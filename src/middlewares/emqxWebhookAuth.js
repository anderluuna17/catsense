function emqxWebhookAuth(req, res, next) {
  const expectedSecret = process.env.EMQX_WEBHOOK_SECRET;

  if (!expectedSecret) {
    return next();
  }

  const receivedSecret = req.get('x-emqx-webhook-secret');

  if (receivedSecret !== expectedSecret) {
    return res.status(401).json({ error: 'Webhook no autorizado' });
  }

  return next();
}

module.exports = emqxWebhookAuth;