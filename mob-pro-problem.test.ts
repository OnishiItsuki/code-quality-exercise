import { describe, expect, it, vi } from 'vitest';

import type { Database, Plan, User } from './database';
import {
  PlanChangeError,
  calculatePlanChangePrice,
  canChangeFromCurrentPlan,
  changeUserPlan,
} from './mob-pro-problem';

function createPlan(overrides: Partial<Plan> = {}): Plan {
  return {
    id: 'plan-basic',
    name: 'Basic',
    price: 1000,
    end: new Date('2099-12-31T00:00:00.000Z'),
    ...overrides,
  };
}

function createUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'user@example.com',
    planId: 'plan-basic',
    name: 'Test User',
    updatedAt: new Date('2025-01-01T00:00:00.000Z'),
    status: 'active',
    option: false,
    address: 'Tokyo',
    flag: false,
    phone: '000-0000-0000',
    price: 0,
    ...overrides,
  };
}

function createDatabase({
  user,
  currentPlan,
  nextPlan,
}: {
  user: User | null;
  currentPlan: Plan | null;
  nextPlan: Plan | null;
}): Database & { updateSpy: ReturnType<typeof vi.fn> } {
  const updateSpy = vi.fn(async () => undefined);

  return {
    plans: {
      findOne: vi.fn(async ({ id }) => {
        if (id === currentPlan?.id) {
          return currentPlan;
        }

        if (id === nextPlan?.id) {
          return nextPlan;
        }

        return null;
      }),
    },
    users: {
      findOne: vi.fn(async ({ id }) => (id === user?.id ? user : null)),
      update: updateSpy,
    },
    updateSpy,
  };
}

describe('canChangeFromCurrentPlan', () => {
  it('returns true for an active user with no outstanding balance and a valid plan', () => {
    const plan = createPlan();
    const user = createUser();

    expect(
      canChangeFromCurrentPlan(plan, user, new Date('2099-01-01T00:00:00.000Z'))
    ).toBe(true);
  });

  it('returns false when the plan has already expired', () => {
    const plan = createPlan({ end: new Date('2025-01-01T00:00:00.000Z') });
    const user = createUser();

    expect(
      canChangeFromCurrentPlan(plan, user, new Date('2025-01-02T00:00:00.000Z'))
    ).toBe(false);
  });
});

describe('calculatePlanChangePrice', () => {
  it('applies tax to the price difference', () => {
    const currentPlan = createPlan({ price: 1000 });
    const nextPlan = createPlan({ id: 'plan-pro', price: 2000 });

    expect(calculatePlanChangePrice(currentPlan, nextPlan)).toBe(1100);
  });
});

describe('changeUserPlan', () => {
  it('updates the user and returns the next plan summary', async () => {
    const user = createUser();
    const currentPlan = createPlan();
    const nextPlan = createPlan({ id: 'plan-pro', name: 'Pro', price: 2000 });
    const database = createDatabase({ user, currentPlan, nextPlan });

    const result = await changeUserPlan(
      database,
      {
        userId: user.id,
        newPlanId: nextPlan.id,
        option: true,
        flag: true,
      },
      new Date('2099-01-01T00:00:00.000Z')
    );

    expect(database.updateSpy).toHaveBeenCalledTimes(1);
    expect(database.updateSpy).toHaveBeenCalledWith(
      { id: user.id },
      {
        ...user,
        planId: nextPlan.id,
        updatedAt: new Date('2099-01-01T00:00:00.000Z'),
        option: true,
        flag: true,
      }
    );
    expect(result).toEqual({
      price: 1100,
      flag: true,
      name: 'Pro',
      id: 'plan-pro',
      option: true,
    });
  });

  it('throws a typed error when the user does not exist', async () => {
    const database = createDatabase({
      user: null,
      currentPlan: createPlan(),
      nextPlan: createPlan({ id: 'plan-pro' }),
    });

    await expect(
      changeUserPlan(
        database,
        {
          userId: 'missing-user',
          newPlanId: 'plan-pro',
          option: false,
          flag: false,
        },
        new Date('2099-01-01T00:00:00.000Z')
      )
    ).rejects.toEqual(new PlanChangeError('USER_NOT_FOUND'));
  });

  it('throws a typed error when the current plan is not changeable', async () => {
    const user = createUser({ status: 'inactive' });
    const currentPlan = createPlan();
    const nextPlan = createPlan({ id: 'plan-pro' });
    const database = createDatabase({ user, currentPlan, nextPlan });

    await expect(
      changeUserPlan(
        database,
        {
          userId: user.id,
          newPlanId: nextPlan.id,
          option: false,
          flag: false,
        },
        new Date('2099-01-01T00:00:00.000Z')
      )
    ).rejects.toEqual(new PlanChangeError('PLAN_CHANGE_NOT_ALLOWED'));
  });
});
