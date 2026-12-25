// `?page=N` pages in the database. Without it the caller gets every row, as before:
// dropdowns, exports and the mobile apps rely on that.
export const findPage = async (Model, filter, { page, limit } = {}, build = (query) => query) => {
  // _id breaks ties, so a row cannot repeat or go missing between pages.
  const find = () => build(Model.find(filter)).sort({ createdAt: -1, _id: -1 });
  if (!page) return { results: await find() };

  const current = Math.max(1, Math.trunc(Number(page)) || 1);
  const size = Math.min(100, Math.max(1, Math.trunc(Number(limit)) || 25));
  const [results, total] = await Promise.all([
    find().skip((current - 1) * size).limit(size),
    Model.countDocuments(filter),
  ]);

  return {
    results,
    paginator: { current_page: current, per_page: size, total, last_page: Math.max(1, Math.ceil(total / size)) },
  };
};

export const searchRegex = (value) => {
  const text = String(value || '').trim().slice(0, 80);
  return text ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
};
