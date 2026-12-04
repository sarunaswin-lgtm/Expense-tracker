import express from 'express';
import {
  getCategoryBudgets,
  upsertCategoryBudget,
  getSplitDebts,
  addSplitDebt,
  settleSplitDebt,
  deleteSplitDebt,
  getSavingsGoals,
  addSavingsGoal,
  contributeToGoal,
  deleteSavingsGoal,
  getActivityLogs
} from '../db.js';

export const budgetsRouter = express.Router();
budgetsRouter.get('/', async (req, res) => {
  try {
    const data = await getCategoryBudgets();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
budgetsRouter.post('/', async (req, res) => {
  try {
    const { category, monthly_limit } = req.body;
    if (!category || !monthly_limit || Number(monthly_limit) <= 0) {
      return res.status(400).json({ success: false, error: 'Category and positive monthly_limit are required.' });
    }
    const data = await upsertCategoryBudget(category, Number(monthly_limit));
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export const splitsRouter = express.Router();
splitsRouter.get('/', async (req, res) => {
  try {
    const data = await getSplitDebts();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
splitsRouter.post('/', async (req, res) => {
  try {
    const { person_name, amount, direction, notes, date } = req.body;
    if (!person_name?.trim() || !amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Person name and positive amount are required.' });
    }
    const data = await addSplitDebt({ person_name: person_name.trim(), amount: Number(amount), direction, notes, date });
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
splitsRouter.patch('/:id/settle', async (req, res) => {
  try {
    await settleSplitDebt(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
splitsRouter.delete('/:id', async (req, res) => {
  try {
    await deleteSplitDebt(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export const goalsRouter = express.Router();
goalsRouter.get('/', async (req, res) => {
  try {
    const data = await getSavingsGoals();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
goalsRouter.post('/', async (req, res) => {
  try {
    const { title, target_amount, target_date } = req.body;
    if (!title?.trim() || !target_amount || Number(target_amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Title and positive target_amount are required.' });
    }
    const data = await addSavingsGoal({ title: title.trim(), target_amount: Number(target_amount), target_date });
    res.status(201).json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
goalsRouter.patch('/:id/contribute', async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Positive contribution amount is required.' });
    }
    const data = await contributeToGoal(req.params.id, Number(amount));
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
goalsRouter.delete('/:id', async (req, res) => {
  try {
    await deleteSavingsGoal(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export const logsRouter = express.Router();
logsRouter.get('/', async (req, res) => {
  try {
    const data = await getActivityLogs();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});
