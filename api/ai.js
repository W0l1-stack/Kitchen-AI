export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    res.status(500).json({ error: 'Server is missing GROQ_API_KEY' });
    return;
  }

  try {
    const { system, messages, max_tokens } = req.body;

    const model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

    const openaiMessages = [];
    if (system) openaiMessages.push({ role: 'system', content: system });
    if (messages) openaiMessages.push(...messages);

    const body = {
      model,
      messages: openaiMessages,
      max_tokens: max_tokens || 1024,
    };

    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`,
      },
      body: JSON.stringify(body),
    });

    const groqResponse = await upstream.json();

    if (!upstream.ok) {
      res.status(upstream.status).json({ error: groqResponse.error?.message || 'Upstream error' });
      return;
    }

    const response = {
      content: [
        {
          type: 'text',
          text: groqResponse.choices?.[0]?.message?.content || '',
        }
      ]
    };

    res.status(200);
    res.setHeader('content-type', 'application/json');
    res.send(JSON.stringify(response));
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Upstream request failed' });
  }
}
