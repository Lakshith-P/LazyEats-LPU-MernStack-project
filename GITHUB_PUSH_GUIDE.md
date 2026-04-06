# How to Push LazyEats to GitHub

## Step 1: Create GitHub Repository
1. Go to https://github.com/new
2. Repository name: `lazyeats-lpu` (or any name you prefer)
3. Keep it **Private** or **Public** (your choice)
4. **DO NOT** initialize with README, .gitignore, or license
5. Click "Create repository"

## Step 2: Push Code from Emergent

Run these commands in the terminal:

```bash
# Navigate to your project
cd /app

# Initialize git (if not already done)
git init

# Add all files
git add .

# Commit your code
git commit -m "Initial commit: LazyEats LPU food ordering platform"

# Add your GitHub repository as remote
# Replace YOUR_USERNAME and YOUR_REPO with your actual GitHub details
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git

# Push to GitHub
git branch -M main
git push -u origin main
```

## Step 3: GitHub Authentication

When prompted for credentials, use:
- **Username**: Your GitHub username
- **Password**: Use a **Personal Access Token** (NOT your GitHub password)

### Create Personal Access Token:
1. Go to: https://github.com/settings/tokens
2. Click "Generate new token" → "Generate new token (classic)"
3. Give it a name: "LazyEats Deploy"
4. Select scopes: Check **`repo`** (all repo permissions)
5. Click "Generate token"
6. **Copy the token** (you won't see it again!)
7. Use this token as your password when pushing

## Step 4: Verify Push
Visit your GitHub repository URL to see your code!

---

# How to Use Less Credits (Save Money!)

## 1. **Don't Call Testing Agent Unnecessarily**
- Testing agent uses ~15-20K tokens per call
- Only call for **major features** or **complex bugs**
- For simple changes: test yourself with curl or screenshots

## 2. **Be Specific in Your Requests**
❌ Bad: "make it better"
✅ Good: "change button color to blue and increase font size to 18px"

## 3. **Batch Multiple Changes Together**
❌ Bad: Multiple separate requests
```
- Change title
- Update colors
- Add new button
```
✅ Good: Single request with all changes
```
- Change title to "LazyEats", update primary color to #E25933, add checkout button
```

## 4. **Use View Commands Sparingly**
- Don't view files unnecessarily
- Use `view_range` to see only needed lines
- Remember what you've seen in previous messages

## 5. **Avoid Regenerating Everything**
- Use `search_replace` for small edits (cheap)
- Don't rewrite entire files for minor changes
- Bulk operations are efficient

## 6. **Test Locally First**
Before calling me for bugs:
```bash
# Check backend logs
tail -n 50 /var/log/supervisor/backend.err.log

# Test API directly
curl http://localhost:8001/api/food-courts

# Check frontend
curl http://localhost:3000
```

## 7. **Use Screenshots Wisely**
- Screenshots cost ~2-3K tokens
- Only take when you need visual verification
- Don't take multiple screenshots of the same page

## 8. **Clear Communication**
- One clear message > Multiple unclear messages
- Include all details upfront
- Reduces back-and-forth (saves tokens)

---

# Estimated Token Costs
- Simple text response: 500-1,000 tokens
- Code generation: 2,000-5,000 tokens
- File viewing: 1,000-3,000 tokens
- Screenshot: 2,000-3,000 tokens
- Testing agent: 15,000-25,000 tokens

**Pro Tip**: Think before asking. Plan your changes. Be specific. This project used ~82K tokens total - could have been 40K with optimization!
