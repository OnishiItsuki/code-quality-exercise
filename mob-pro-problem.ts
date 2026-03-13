import { db } from './database';

// プラン情報を取得
async function getData(id: string) {
  const val = await db.plans.findOne({ id });
  if (!val) {
    return null;
  }
  return val;
}

// チェック処理
function check(plan: any, user: any): boolean {
  // プランが有効期間内か
  const tmp = new Date();
  const days = (plan.end.getTime() - tmp.getTime()) / (1000 * 60 * 60 * 24);
  if (days < 0) return false;

  // ユーザーのステータス確認
  if (user.status !== 'active') return false;

  // 未払いチェック
  if (user.price > 0) return false;

  return true;
}

// プラン変更処理
async function handle(
  userId: string,
  newPlanId: string,
  option: boolean,
  flag: boolean
) {
  const user = await db.users.findOne({ id: userId });
  if (user) {
    const current = await getData(user.planId);
    if (current) {
      const next = await getData(newPlanId);
      if (next) {
        if (check(current, user)) {
          // 金額計算
          const price = next.price - current.price;
          const val2 = price * 1.1;

          // 更新
          await db.users.update(
            { id: userId },
            {
              email: user.email,
              planId: newPlanId,
              name: user.name,
              updatedAt: new Date(),
              status: user.status,
              option: option,
              address: user.address,
              flag: flag,
              phone: user.phone,
            }
          );

          return {
            price: val2,
            flag: flag,
            name: next.name,
            id: next.id,
            option: option,
          };
        } else {
          throw new Error('error');
        }
      } else {
        throw new Error('error');
      }
    } else {
      throw new Error('error');
    }
  } else {
    throw new Error('error');
  }
}
