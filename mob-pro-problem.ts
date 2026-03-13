import { db } from './database';

interface Plan {
  id: string;
  name: string;
  price: number;
  end: Date;
}

interface User {
  id: string;
  email: string;
  name: string;
  planId: string;
  status: 'active' | 'inactive';
  address: string;
  phone: string;
  outstandingBalance: number;
}

const TAX_RATE = 1.1;

async function findPlanById(planId: string): Promise<Plan | null> {
  return await db.plans.findOne({ id: planId });
}

function isPlanChangeable(plan: Plan, user: User): boolean {
  const now = new Date();
  const remainingDays = (plan.end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (remainingDays < 0) return false;
  if (user.status !== 'active') return false;
  if (user.outstandingBalance > 0) return false;
  return true;
}

async function changePlan(
  userId: string,
  newPlanId: string,
  option: boolean,
  flag: boolean
): Promise<{ priceWithTax: number; flag: boolean; name: string; id: string; option: boolean }> {
  const user = await db.users.findOne({ id: userId });
  if (!user) {
    throw new Error('User not found');
  }

  const currentPlan = await findPlanById(user.planId);
  if (!currentPlan) {
    throw new Error('Current plan not found');
  }

  const newPlan = await findPlanById(newPlanId);
  if (!newPlan) {
    throw new Error('New plan not found');
  }

  if (!isPlanChangeable(currentPlan, user)) {
    throw new Error('Plan change is not allowed for this user');
  }

  const priceDifference = newPlan.price - currentPlan.price;
  const priceWithTax = priceDifference * TAX_RATE;

  await db.users.update(
    { id: userId },
    {
      planId: newPlanId,
      updatedAt: new Date(),
      option,
      flag,
    }
  );

  return {
    priceWithTax,
    flag,
    name: newPlan.name,
    id: newPlan.id,
    option,
  };
}
