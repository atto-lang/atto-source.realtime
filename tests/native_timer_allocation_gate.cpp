#include "oreslang/runtime/HardRealtimeTimerQueue.hpp"
#include <cassert>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <limits>

// GNU/ELF link wrapping counts direct C and C++ allocation API references
// from this executable; it does not interpose inside arbitrary shared libraries.
static bool watch = false;
static std::size_t allocations = 0;
static void record() noexcept { if (watch) ++allocations; }
extern "C" {
void* __real_malloc(std::size_t);
void* __real_calloc(std::size_t, std::size_t);
void* __real_realloc(void*, std::size_t);
void* __real_aligned_alloc(std::size_t, std::size_t);
int __real_posix_memalign(void**, std::size_t, std::size_t);
void* __wrap_malloc(std::size_t n) { record(); return __real_malloc(n); }
void* __wrap_calloc(std::size_t n, std::size_t s) { record(); return __real_calloc(n,s); }
void* __wrap_realloc(void* p, std::size_t n) { record(); return __real_realloc(p,n); }
void* __wrap_aligned_alloc(std::size_t a, std::size_t n) { record(); return __real_aligned_alloc(a,n); }
int __wrap_posix_memalign(void** p, std::size_t a, std::size_t n) { record(); return __real_posix_memalign(p,a,n); }
void* __real__Znwm(std::size_t);
void* __real__Znam(std::size_t);
void* __real__ZnwmSt11align_val_t(std::size_t, std::align_val_t);
void* __real__ZnamSt11align_val_t(std::size_t, std::align_val_t);
void* __real__ZnwmRKSt9nothrow_t(std::size_t, const std::nothrow_t&) noexcept;
void* __real__ZnamRKSt9nothrow_t(std::size_t, const std::nothrow_t&) noexcept;
void* __real__ZnwmSt11align_val_tRKSt9nothrow_t(std::size_t, std::align_val_t, const std::nothrow_t&) noexcept;
void* __real__ZnamSt11align_val_tRKSt9nothrow_t(std::size_t, std::align_val_t, const std::nothrow_t&) noexcept;
void* __wrap__Znwm(std::size_t n) { record(); return __real__Znwm(n); }
void* __wrap__Znam(std::size_t n) { record(); return __real__Znam(n); }
void* __wrap__ZnwmSt11align_val_t(std::size_t n, std::align_val_t a) { record(); return __real__ZnwmSt11align_val_t(n,a); }
void* __wrap__ZnamSt11align_val_t(std::size_t n, std::align_val_t a) { record(); return __real__ZnamSt11align_val_t(n,a); }
void* __wrap__ZnwmRKSt9nothrow_t(std::size_t n, const std::nothrow_t& t) noexcept { record(); return __real__ZnwmRKSt9nothrow_t(n,t); }
void* __wrap__ZnamRKSt9nothrow_t(std::size_t n, const std::nothrow_t& t) noexcept { record(); return __real__ZnamRKSt9nothrow_t(n,t); }
void* __wrap__ZnwmSt11align_val_tRKSt9nothrow_t(std::size_t n, std::align_val_t a, const std::nothrow_t& t) noexcept { record(); return __real__ZnwmSt11align_val_tRKSt9nothrow_t(n,a,t); }
void* __wrap__ZnamSt11align_val_tRKSt9nothrow_t(std::size_t n, std::align_val_t a, const std::nothrow_t& t) noexcept { record(); return __real__ZnamSt11align_val_tRKSt9nothrow_t(n,a,t); }
}

// Volatile function pointers prevent optimizer allocation elision. Exercise
// every interception entry before trusting the zero-allocation observation.
static void controls() {
    auto* (*volatile m)(std::size_t) = std::malloc;
    auto* (*volatile c)(std::size_t,std::size_t) = std::calloc;
    auto* (*volatile r)(void*,std::size_t) = std::realloc;
    auto* (*volatile a)(std::size_t,std::size_t) = std::aligned_alloc;
    int (*volatile p)(void**,std::size_t,std::size_t) = posix_memalign;
    void* (*volatile n)(std::size_t) = ::operator new;
    void* (*volatile na)(std::size_t) = ::operator new[];
    void* (*volatile al)(std::size_t,std::align_val_t) = ::operator new;
    void* (*volatile ala)(std::size_t,std::align_val_t) = ::operator new[];
    void* (*volatile nt)(std::size_t,const std::nothrow_t&) noexcept = ::operator new;
    void* (*volatile nta)(std::size_t,const std::nothrow_t&) noexcept = ::operator new[];
    void* (*volatile ant)(std::size_t,std::align_val_t,const std::nothrow_t&) noexcept = ::operator new;
    void* (*volatile anta)(std::size_t,std::align_val_t,const std::nothrow_t&) noexcept = ::operator new[];
    watch = true;
    auto check = [](void* ptr, std::size_t before) { assert(ptr && allocations == before + 1); };
    auto before=allocations; void* x=m(16); check(x,before);
    before=allocations; x=r(x,32); check(x,before); std::free(x);
    before=allocations; x=c(2,16); check(x,before); std::free(x);
    before=allocations; x=a(64,64); check(x,before); std::free(x);
    before=allocations; x=nullptr; assert(p(&x,64,64)==0); check(x,before); std::free(x);
    before=allocations; x=n(16); check(x,before); ::operator delete(x);
    before=allocations; x=na(16); check(x,before); ::operator delete[](x);
    before=allocations; x=al(64,std::align_val_t{64}); check(x,before); ::operator delete(x,std::align_val_t{64});
    before=allocations; x=ala(64,std::align_val_t{64}); check(x,before); ::operator delete[](x,std::align_val_t{64});
    before=allocations; x=nt(16,std::nothrow); check(x,before); ::operator delete(x);
    before=allocations; x=nta(16,std::nothrow); check(x,before); ::operator delete[](x);
    before=allocations; x=ant(64,std::align_val_t{64},std::nothrow); check(x,before); ::operator delete(x,std::align_val_t{64});
    before=allocations; x=anta(64,std::align_val_t{64},std::nothrow); check(x,before); ::operator delete[](x,std::align_val_t{64});
    watch = false;
    assert(allocations == 13);
}

template<std::size_t C> static std::size_t exercise() {
    using Q=oreslang::runtime::realtime::HardRealtimeTimerQueue<C>;
    using S=typename Q::Status;
    Q q; // Bootstrap outside the observed interval.
    typename Q::Handle a{}, b{}, denied{};
    typename Q::Expired due{};
    typename Q::Start start{};
    std::size_t revoked=0, ops=0;
    std::uint64_t next=0;
    auto check=[&](S actual,S expected){++ops; assert(actual==expected);};
    watch=true;
    for(std::uint64_t i=0;i<10000;++i){
        auto now=i*4;
        check(q.arm_after(now,1,7,1,0,a),S::Ok);
        check(q.arm_after(UINT64_MAX,1,7,1,0,denied),S::Overflow);
        check(q.next_deadline_ns(next),S::Ok); assert(next==now+1);
        check(q.poll_due(now,due),S::NotReady);
        check(q.poll_due(now+1,due),S::Ok);
        check(q.claim_start(a,7,2,UINT64_MAX,start),S::Stale);
        if(i%3==0) check(q.cancel(a),S::Ok);
        else if(i%3==1) check(q.revoke_actor(7,1,revoked),S::Ok);
        else check(q.claim_start(a,7,1,now+2,start),S::DeadlineMissed);
        check(q.cancel(a),S::Stale);
        check(q.arm_after(now+2,0,7,2,0,b),S::Ok);
        check(q.poll_due(now+2,due),S::Ok);
        check(q.claim_start(b,7,2,now+2,start),S::Ok);
        check(q.poll_due(now+1,due),S::ClockBackwards);
        assert(q.outstanding()==0);
    }
    q.close(); ++ops;
    check(q.poll_due(UINT64_MAX,due),S::Closed);
    watch=false;
    return ops;
}
int main(){
    controls();
    const auto before=allocations;
    const auto ops=exercise<1>()+exercise<2>()+exercise<8>()+exercise<64>();
    assert(allocations==before);
    std::printf("TIMER_ALLOCATION_PASS controls=%zu hot_operations=%zu observed_allocations=%zu\n",before,ops,allocations-before);
}
