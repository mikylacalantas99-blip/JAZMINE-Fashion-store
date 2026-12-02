export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();

  const GAS_URL = process.env.GAS_WEBAPP_URL;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

  try {
    if (req.method === "POST" && req.body && req.body.action === "aiChat") {
      const userPrompt = req.body.message || "";
      const systemContext = `You are JadeBot, the friendly AI fashion stylist and customer support assistant for Jade Pagnanawon's Online Fashion Store.
      We sell: Fashion Clothes, Footwear, Headwear, Accessories, and Bags.
      Payment Method: GCash only. Account Name: Jade Pagnanawon, GCash Number: +63-918 644 5435.
      Keep answers concise, helpful, and stylish.`;

      if (GEMINI_API_KEY) {
        const aiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemContext}\n\nCustomer: ${userPrompt}` }] }]
            })
          }
        );
        const aiData = await aiRes.json();
        const reply = aiData?.candidates?.[0]?.content?.parts?.[0]?.text || "I'd love to help you style an outfit or check payment details!";
        return res.status(200).json({ status: "success", reply });
      } else {
        const lower = userPrompt.toLowerCase();
        let reply = "Welcome to Jade Fashion Studio! Ask me about our clothes, footwear, headwear, accessories, bags, or GCash checkout.";
        if (lower.includes("gcash") || lower.includes("pay")) {
          reply = "We accept GCash! Send payment to Jade Pagnanawon (+63-918 644 5435) or scan the QR code at checkout, then enter your 13-digit GCash Reference Number.";
        } else if (lower.includes("ship") || lower.includes("deliver")) {
          reply = "We ship nationwide across the Philippines within 2–5 business days once your GCash payment is verified.";
        } else if (lower.includes("recommend") || lower.includes("outfit")) {
          reply = "Try pairing our Manila Linen Oversized Blazer with the Structured Vegan Leather Tote and Davao Suede Loafers!";
        }
        return res.status(200).json({ status: "success", reply });
      }
    }

    if (req.method === "GET") {
      const action = req.query.action || "getAll";
      const response = await fetch(`${GAS_URL}?action=${encodeURIComponent(action)}`);
      const data = await response.json();
      return res.status(200).json(data);
    }

    if (req.method === "POST") {
      const response = await fetch(GAS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body)
      });
      const data = await response.json();
      return res.status(200).json(data);
    }
  } catch (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
}
