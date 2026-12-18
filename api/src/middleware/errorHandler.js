export default (err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON body" });
  }
  if (err.code === "P2002") {
    return res.status(409).json({ error: "Already exists" });
  }
  if (err.code === "P2025") {
    return res.status(404).json({ error: "Not found" });
  }
  if (err.code === "P2003") {
    return res.status(400).json({ error: "Related record doesn't exist" });
  }
  if (err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err.code === "P2003") {
    return res.status(400).json({ error: "Related record doesn't exist" });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
