import { db, type Database, type Plan, type User } from './database';

const TAX_RATE = 1.1;
const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24;

export type PlanChangeErrorCode =
  | 'USER_NOT_FOUND'
  | 'CURRENT_PLAN_NOT_FOUND'
  | 'NEXT_PLAN_NOT_FOUND'
  | 'PLAN_CHANGE_NOT_ALLOWED';

const PLAN_CHANGE_ERROR_MESSAGES: Record<PlanChangeErrorCode, string> = {
  USER_NOT_FOUND: 'User was not found.',
  CURRENT_PLAN_NOT_FOUND: 'Current plan was not found.',
  NEXT_PLAN_NOT_FOUND: 'Next plan was not found.',
  PLAN_CHANGE_NOT_ALLOWED: 'The current user and plan are not eligible for a plan change.',
};

export class PlanChangeError extends Error {
  constructor(public readonly code: PlanChangeErrorCode) {
    super(PLAN_CHANGE_ERROR_MESSAGES[code]);
    this.name = 'PlanChangeError';
  }
}

export interface ChangeUserPlanInput {
  userId: string;
  newPlanId: string;
  option: boolean;
  flag: boolean;
}

export interface PlanChangeSummary {
  price: number;
  flag: boolean;
  name: string;
  id: string;
  option: boolean;
}

export async function getPlanById(
  database: Database,
  planId: string
): Promise<Plan | null> {
  return database.plans.findOne({ id: planId });
}

export function canChangeFromCurrentPlan(
  currentPlan: Plan,
  user: User,
  now: Date = new Date()
): boolean {
  const remainingDays =
    (currentPlan.end.getTime() - now.getTime()) / MILLISECONDS_PER_DAY;

  if (remainingDays < 0) {
    return false;
  }

  if (user.status !== 'active') {
    return false;
  }

  if (user.price > 0) {
    return false;
  }

  return true;
}

export function calculatePlanChangePrice(
  currentPlan: Plan,
  nextPlan: Plan
): number {
  const priceDifference = nextPlan.price - currentPlan.price;

  return Math.round(priceDifference * TAX_RATE * 100) / 100;
}

function buildUpdatedUserRecord(
  user: User,
  input: ChangeUserPlanInput,
  now: Date
): User {
  return {
    ...user,
    planId: input.newPlanId,
    updatedAt: now,
    option: input.option,
    flag: input.flag,
  };
}

function buildPlanChangeSummary(
  nextPlan: Plan,
  input: ChangeUserPlanInput,
  price: number
): PlanChangeSummary {
  return {
    price,
    flag: input.flag,
    name: nextPlan.name,
    id: nextPlan.id,
    option: input.option,
  };
}

export async function changeUserPlan(
  database: Database,
  input: ChangeUserPlanInput,
  now: Date = new Date()
): Promise<PlanChangeSummary> {
  const user = await database.users.findOne({ id: input.userId });
  if (!user) {
    throw new PlanChangeError('USER_NOT_FOUND');
  }

  const currentPlan = await getPlanById(database, user.planId);
  if (!currentPlan) {
    throw new PlanChangeError('CURRENT_PLAN_NOT_FOUND');
  }

  const nextPlan = await getPlanById(database, input.newPlanId);
  if (!nextPlan) {
    throw new PlanChangeError('NEXT_PLAN_NOT_FOUND');
  }

  if (!canChangeFromCurrentPlan(currentPlan, user, now)) {
    throw new PlanChangeError('PLAN_CHANGE_NOT_ALLOWED');
  }

  const updatedUser = buildUpdatedUserRecord(user, input, now);
  await database.users.update({ id: input.userId }, updatedUser);

  return buildPlanChangeSummary(
    nextPlan,
    input,
    calculatePlanChangePrice(currentPlan, nextPlan)
  );
}

export async function handle(
  userId: string,
  newPlanId: string,
  option: boolean,
  flag: boolean
): Promise<PlanChangeSummary> {
  return changeUserPlan(db, { userId, newPlanId, option, flag });
}
