# Measurement only: runs VeilCore's comparison circuit under emp-ag (authenticated garbling
# by the protocol's authors). emp-tool, emp-ot and emp-ag are NOT vendored: build and
# install them from the commits in README.md, then point CMAKE_PREFIX_PATH at the prefix
# and EMP_AG_DIR at an emp-ag checkout (it is header-only).
cmake_minimum_required(VERSION 3.25)
project(vc2pc-emp CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
find_package(emp-tool REQUIRED)
find_package(emp-ot REQUIRED)
add_executable(vc2pc-emp main.cpp)
target_include_directories(vc2pc-emp PRIVATE ${EMP_AG_DIR})
target_link_libraries(vc2pc-emp PRIVATE emp-ot::emp-ot emp-tool::emp-tool)
