import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
 testDir:"./e2e", timeout:45000, use:{baseURL:"http://localhost:3000",trace:"retain-on-failure",screenshot:"only-on-failure"},
 projects:[{name:"chromium",use:{...devices["Desktop Chrome"]}}],
 webServer:[
 {command:"npm run api",url:"http://127.0.0.1:4000/health",reuseExistingServer:!process.env.CI,timeout:30000},
 {command:"npm run dev",url:"http://localhost:3000",reuseExistingServer:!process.env.CI,timeout:90000,env:{API_BASE_URL:"http://127.0.0.1:4000/api/v1",NEXTAUTH_URL:"http://localhost:3000",NEXTAUTH_SECRET:"playwright-test-only-secret-not-for-production"}}
 ]
});
