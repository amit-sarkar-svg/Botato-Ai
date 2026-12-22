import { createSlice } from '@reduxjs/toolkit';

const userSlice = createSlice({
  name: 'user',
  initialState: {
    userdata: undefined, // Session check pending. A signed-out user is null.
  },
  reducers: {
    setUser: (state, action) => {
      state.userdata = action.payload;
    },
    clearUser: (state) => {
      state.userdata = null;
    },
  },
});

export const { setUser, clearUser } = userSlice.actions;

export default userSlice.reducer;