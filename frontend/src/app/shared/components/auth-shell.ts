import { Component } from '@angular/core';

/**
 * Split layout used by the sign-in and sign-up pages, matching the Figma
 * "Sign Up" / "Log In" frames: a soft illustration panel on the left and the
 * form column on the right.
 */
@Component({
  selector: 'app-auth-shell',
  template: `
    <div class="container-page py-10 lg:py-14">
      <div class="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div class="hidden overflow-hidden rounded-[4px] bg-[#CBE4E8] lg:block">
          <div class="flex h-[520px] items-center justify-center p-10">
            <div class="relative">
              <div class="h-[400px] w-[220px] rounded-[28px] border-[6px] border-white bg-white p-4 shadow-[0_30px_60px_rgba(0,0,0,0.12)]">
                <div class="mx-auto h-1.5 w-12 rounded-full bg-[#E5E5E5]"></div>
                <div class="mt-4 h-[150px] rounded-[10px] bg-[#F5F5F5]"></div>
                <div class="mt-3 h-2.5 w-4/5 rounded-full bg-[#E5E5E5]"></div>
                <div class="mt-2 h-2.5 w-2/3 rounded-full bg-[#E5E5E5]"></div>
                <div class="mt-4 h-9 rounded-[6px] bg-tangerine"></div>
                <div class="mt-3 grid grid-cols-3 gap-2">
                  <div class="h-12 rounded-[6px] bg-[#F5F5F5]"></div>
                  <div class="h-12 rounded-[6px] bg-[#F5F5F5]"></div>
                  <div class="h-12 rounded-[6px] bg-[#F5F5F5]"></div>
                </div>
              </div>
              <div class="absolute -start-14 bottom-10 flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-[0_20px_40px_rgba(0,0,0,0.12)]">
                <svg viewBox="0 0 24 24" class="h-10 w-10 text-tangerine" fill="none" stroke="currentColor" stroke-width="1.5">
                  <path d="M4 5h2l2.2 10.5a2 2 0 0 0 2 1.6h6.9a2 2 0 0 0 2-1.55L21 8H7" stroke-linecap="round" stroke-linejoin="round" />
                  <circle cx="10.5" cy="20" r="1.3" />
                  <circle cx="18" cy="20" r="1.3" />
                </svg>
              </div>
              <div class="absolute -end-10 top-8 h-16 w-16 rounded-2xl bg-white/70"></div>
            </div>
          </div>
        </div>

        <div class="mx-auto w-full max-w-[380px]">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class AuthShell {}
