# Clerk Authentication Setup

This application now uses Clerk for authentication. Follow these steps to set it up:

## 1. Create a Clerk Account

1. Go to [clerk.com](https://clerk.com)
2. Sign up for a free account
3. Create a new application

## 2. Get Your API Keys

1. In your Clerk dashboard, go to the "API Keys" section
2. Copy your **Publishable Key** and **Secret Key**

## 3. Configure Environment Variables

Create a `.env.local` file in your project root with the following variables:

```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_your_publishable_key_here
CLERK_SECRET_KEY=sk_test_your_secret_key_here

# Mapbox (existing)
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=pk.eyJ1IjoiZG1jZ2F1Z2hleSIsImEiOiJjbWU2OGF3cmEwenJqMmxwdWhxZm01d2EyIn0.-Rv4wnO5M5Rn9e396D6dSQ

# Database (existing)
DATABASE_URL="file:./dev.db"
```

## 4. Configure Clerk Settings

In your Clerk dashboard:

1. **Authentication Methods**: Enable the authentication methods you want (Email, Google, etc.)
2. **User Management**: Configure user roles and permissions if needed
3. **Appearance**: Customize the sign-in/sign-up pages to match your brand

## 5. Test the Application

1. Start your development server: `npm run dev`
2. Visit your application
3. You should see a sign-in page if not authenticated
4. Sign up or sign in to access the application

## Features Added

- ✅ **Protected Routes**: All routes except the home page require authentication
- ✅ **Sign In/Sign Up**: Built-in authentication forms
- ✅ **User Management**: User button in the header for profile management
- ✅ **Automatic Redirects**: Users are redirected to sign-in when accessing protected routes
- ✅ **Session Management**: Automatic session handling and persistence

## Security

- All API routes are protected by default
- User sessions are managed securely by Clerk
- No sensitive data is stored locally
- Automatic logout on session expiration

## Customization

You can customize the authentication experience by:

1. **Styling**: Modify the SignIn component appearance
2. **Fields**: Add custom fields to the sign-up form
3. **Redirects**: Configure where users go after sign-in/sign-up
4. **User Data**: Access user information in your components

## Troubleshooting

If you encounter issues:

1. **Check API Keys**: Ensure your Clerk API keys are correct
2. **Environment Variables**: Make sure `.env.local` is in the project root
3. **Clerk Dashboard**: Verify your application settings in Clerk
4. **Console Errors**: Check browser console for any authentication errors
