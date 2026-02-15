import { User } from '../types';
import { supabase } from './supabase';

const USERS_DB_KEY = 'coppercheck_users_db';
const SESSION_KEY = 'coppercheck_session';

interface StoredUser extends User {
  password: string; 
}

export const authService = {
  async signup(email: string, password: string, name: string): Promise<User> {
    if (supabase) {
      console.log("Attempting Supabase Signup:", email);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name } // Metadata
        }
      });
      
      if (error) {
        console.error("Supabase Signup Error:", error);
        // Handle common Supabase duplicate user error messages
        // Note: 'User already registered' is standard, but some configs conceal this.
        if (
          error.message.toLowerCase().includes('registered') || 
          error.message.toLowerCase().includes('exists') ||
          error.status === 422
        ) {
          throw new Error('Account already exists. Please Log In.');
        }
        throw error;
      }

      // Check if Supabase returned a user but indicated it already exists (empty identities array)
      // This happens when "Prevent Email Enumeration" is enabled in Supabase project settings.
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        throw new Error('Account already exists. Please Log In.');
      }

      if (!data.user) {
        console.error("Supabase Signup: No user returned", data);
        throw new Error("Signup successful but no user data returned. Please check your email for confirmation.");
      }
      
      return { 
        id: data.user.id, 
        email: data.user.email!, 
        name: data.user.user_metadata?.name || name 
      };
    } else {
      // Local Mock Implementation
      await new Promise(r => setTimeout(r, 500)); // Simulate network
      const usersJson = localStorage.getItem(USERS_DB_KEY);
      const users: StoredUser[] = usersJson ? JSON.parse(usersJson) : [];
      
      // Check for existing user (Case Insensitive)
      if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
        throw new Error('Account already exists. Please Log In.');
      }

      const newUser: StoredUser = {
        id: crypto.randomUUID(),
        email,
        password,
        name
      };

      users.push(newUser);
      localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
      localStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
      return { id: newUser.id, email: newUser.email, name: newUser.name };
    }
  },

  async login(email: string, password: string): Promise<User> {
    if (supabase) {
      console.log("Attempting Supabase Login:", email);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      
      if (error) {
        console.error("Supabase Login Error:", error);
        if (error.message === 'Invalid login credentials') {
          throw new Error('Invalid email or password.');
        }
        throw error;
      }
      
      if (!data.user) throw new Error("Login failed - No user data");

      return { 
        id: data.user.id, 
        email: data.user.email!, 
        name: data.user.user_metadata?.name || 'User' 
      };
    } else {
      // Local Mock Implementation
      await new Promise(r => setTimeout(r, 500));
      const usersJson = localStorage.getItem(USERS_DB_KEY);
      const users: StoredUser[] = usersJson ? JSON.parse(usersJson) : [];
      const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);

      if (!user) {
        // If email exists but password wrong vs email doesn't exist
        const emailExists = users.some(u => u.email.toLowerCase() === email.toLowerCase());
        if (!emailExists) {
             throw new Error('Account not found. Please Sign Up.');
        }
        throw new Error('Invalid password.');
      }
      
      const sessionUser = { id: user.id, email: user.email, name: user.name };
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
      return sessionUser;
    }
  },

  async logout(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  },

  async getUser(): Promise<User | null> {
    if (supabase) {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
         console.error("Supabase Session Error:", error);
         return null;
      }
      if (data.session?.user) {
        return {
          id: data.session.user.id,
          email: data.session.user.email!,
          name: data.session.user.user_metadata?.name || 'User'
        };
      }
      return null;
    } else {
      const sessionJson = localStorage.getItem(SESSION_KEY);
      return sessionJson ? JSON.parse(sessionJson) : null;
    }
  }
};