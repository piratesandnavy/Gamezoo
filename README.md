# GameZoo

create a Central Portal for the games factory. target: teenagers especially in asia nad north america

factory portal Handles:

login auth

subscription and stripe payment

user profile and points, streaks, collectibles from different games.

Then each game (my other lovable projects) checks the portal session.

Example structure: (names are illustrative in the example)

portal.gamezoo.com
gamezoo.com/game1
gamezoo.com/game2
gamezoo.com/game3



Access control

Check Stripe status → unlock games

Flow

User logs in

Stripe subscription verified

Access token issued

All games read that token

Example pseudo-flow:

User login
↓
Auth session
↓
Check Stripe subscription
↓
Grant access to premium games

Each game simply checks:

if (user.isSubscribed) {
  allow access
}

build it so that i just need to add this last user.issubscribed to all my other and future games to add them to this factory

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://gamezoo.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/cd00e42d-038b-4e54-be94-6f2b7b48ec86).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
