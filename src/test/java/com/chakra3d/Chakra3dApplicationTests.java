package com.chakra3d;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Smoke tests: the context starts, the car API serves the 6 launch cars,
 * pack status reports "coming soon" for a car with no pack yet, and the
 * Actuator health endpoint is up. These run in {@code mvn package}.
 */
@SpringBootTest
@AutoConfigureMockMvc
class Chakra3dApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void contextLoads() {
    }

    @Test
    void carsApiReturnsSixCars() throws Exception {
        // GET /api/cars returns { site: {...}, cars: [...] }.
        mockMvc.perform(get("/api/cars"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cars", hasSize(6)))
                .andExpect(jsonPath("$.cars[0].slug", is("mahindra-thar")))
                .andExpect(jsonPath("$.cars[2].slug", is("toyota-fortuner")))
                .andExpect(jsonPath("$.cars[5].slug", is("ford-mustang")));
    }

    @Test
    void carApiReturnsRevueltoWith1001Bhp() throws Exception {
        mockMvc.perform(get("/api/cars/lamborghini-revuelto"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.engine.powerBhp", is(1001)));
    }

    @Test
    void packStatusReportsComingSoon() throws Exception {
        mockMvc.perform(get("/api/packs/mahindra-thar/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ready", is(false)));
    }

    @Test
    void healthIsUp() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")));
    }
}
