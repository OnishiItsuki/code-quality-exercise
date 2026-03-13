export type UserStatus = 'active' | 'inactive' | 'suspended';

export interface Plan {
  id: string;
  name: string;
  price: number;
  end: Date;
}

export interface User {
  id: string;
  email: string;
  planId: string;
  name: string;
  updatedAt: Date;
  status: UserStatus;
  option: boolean;
  address: string;
  flag: boolean;
  phone: string;
  price: number;
}

export interface PlanQuery {
  id: string;
}

export interface UserQuery {
  id: string;
}

export interface PlanRepository {
  findOne(query: PlanQuery): Promise<Plan | null>;
}

export interface UserRepository {
  findOne(query: UserQuery): Promise<User | null>;
  update(query: UserQuery, value: User): Promise<void>;
}

export interface Database {
  plans: PlanRepository;
  users: UserRepository;
}

async function missingDatabaseClient(): Promise<never> {
  throw new Error('Database client is not configured.');
}

export const db: Database = {
  plans: {
    findOne: missingDatabaseClient,
  },
  users: {
    findOne: missingDatabaseClient,
    update: missingDatabaseClient,
  },
};
