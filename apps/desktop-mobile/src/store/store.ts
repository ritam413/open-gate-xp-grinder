/**
 * @file Redux Toolkit store factory and typed React hooks for RPG presentation state.
 */
import { configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import { rpgReducer } from "./rpgSlice";

/** Create an isolated store instance (used in production and unit tests). */
export function createRpgStore() {
  return configureStore({
    reducer: {
      rpg: rpgReducer,
    },
  });
}

export const store = createRpgStore();

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
