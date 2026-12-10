#include "oreslang/runtime/HardRealtimeTimerQueue.hpp"
#include <array>
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <limits>

using Q = oreslang::runtime::realtime::HardRealtimeTimerQueue<2>;
using S = Q::Status;
using U = std::uint64_t;

int main() {
    constexpr U top = std::numeric_limits<U>::max();
    unsigned cases = 0, ready_count = 0, missed_count = 0;
    for (U d0 = 0; d0 < 3; ++d0)
    for (U d1 = 0; d1 < 3; ++d1)
    for (U b0 = 0; b0 < 3; ++b0)
    for (U b1 = 0; b1 < 3; ++b1)
    for (U now = 0; now < 6; ++now)
    for (U lag = 0; lag < 3; ++lag)
    for (unsigned mode = 0; mode < 3; ++mode) {
        Q q;
        const std::array<U, 2> deadlines{d0, d1};
        const std::array<U, 2> budgets{b0, b1};
        std::array<Q::Handle, 2> handles{};
        std::array<bool, 2> ready{};
        Q::Handle denied{};
        Q::Expired expired{};
        Q::Start start{};
        for (unsigned i = 0; i < 2; ++i)
            assert(q.arm_after(0, deadlines[i], 7, i + 1, budgets[i], handles[i]) == S::Ok);
        assert(q.arm_after(top, 1, 8, 1, 0, denied) == S::Overflow);
        assert(q.arm_after(top, 0, 8, 1, 0, denied) == S::Full);
        assert(denied.domain == 0 && q.outstanding() == 2);
        U next = top;
        assert(q.next_deadline_ns(next) == S::Ok);
        assert(next == (d0 <= d1 ? d0 : d1));
        // Independent ordering oracle for the two initial admissions.
        const std::array<unsigned, 2> order = d0 <= d1
            ? std::array<unsigned, 2>{0, 1} : std::array<unsigned, 2>{1, 0};
        for (unsigned i : order) {
            if (deadlines[i] > now) break;
            assert(q.poll_due(now, expired) == S::Ok);
            assert(expired.handle.slot == handles[i].slot);
            assert(expired.handle.generation == handles[i].generation);
            assert(expired.handle.domain == handles[i].domain);
            assert(expired.deadline_ns == deadlines[i] && expired.observed_expiry_ns == now);
            assert(expired.actor_id == 7 && expired.actor_generation == i + 1);
            assert(q.outstanding() == 2);
            ready[i] = true;
            ++ready_count;
        }
        assert(q.poll_due(now, expired) == S::NotReady);
        if (now) assert(q.poll_due(now - 1, expired) == S::ClockBackwards);
        for (unsigned i : order) {
            if (mode == 1 || !ready[i]) {
                assert(q.cancel(handles[i]) == S::Ok);
            } else if (mode == 2) {
                std::size_t revoked = 0;
                assert(q.revoke_actor(7, i + 1, revoked) == S::Ok && revoked == 1);
            } else {
                assert(q.claim_start(handles[i], 7, 3, top, start) == S::Stale);
                const U lateness = now + lag - deadlines[i];
                const auto expected = lateness <= budgets[i] ? S::Ok : S::DeadlineMissed;
                assert(q.claim_start(handles[i], 7, i + 1, now + lag, start) == expected);
                assert(start.lateness_ns == lateness && start.maximum_lateness_ns == budgets[i]);
                assert(start.deadline_ns == deadlines[i] && start.claimed_at_ns == now + lag);
                missed_count += expected == S::DeadlineMissed;
            }
            assert(q.cancel(handles[i]) == S::Stale);
        }
        assert(q.outstanding() == 0);
        assert(q.next_deadline_ns(next) == S::NotReady);
        Q::Handle reused{};
        assert(q.arm_after(now + lag, 0, 7, 3, 0, reused) == S::Ok);
        assert(reused.generation > handles[reused.slot].generation);
        assert(q.cancel(handles[reused.slot]) == S::Stale);
        q.close();
        assert(q.outstanding() == 0 && q.poll_due(top, expired) == S::Closed);
        ++cases;
    }
    assert(cases == 4374);
    std::printf("TIMER_MATRIX_PASS cases=%u ready=%u missed=%u\n", cases, ready_count, missed_count);
}
