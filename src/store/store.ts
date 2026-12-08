import { configureStore } from "@reduxjs/toolkit";
import { persistenceMiddleware } from "./persistenceMiddleware";
import tierReducer from "./tierSlice";

export const store = configureStore({
  reducer: {
    tier: tierReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(persistenceMiddleware.middleware),
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
